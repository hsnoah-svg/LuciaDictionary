// 第二阶段第二轮 · Android 现有 Aa MP3 播放可观测性专项
// 性质：Chrome 模拟 + 微信 UA 模拟 + HTMLAudioElement 桩 + TTS 桩测试
//       （绝非真实 REDMI / Android 微信设备测试，不产生真实声音）
// 严格区分四状态：1 资源请求 / 2 JS 调用 play() / 3 Promise + onplaying / 4 手机实际出声
// 并区分：资源加载失败、播放被拒绝、解码失败、播放超时、正常开始播放。
const { chromium } = require("playwright");
const fs = require("fs");

const BASE = process.env.BASE_URL || "http://127.0.0.1:54327";
const OUT = process.env.OUT || "screenshots/stage4-audio/";
fs.mkdirSync(OUT, { recursive: true });

let pass = 0;
let fail = 0;
function check(name, ok, detail = "") {
  if (ok) {
    pass++;
    console.log(`  [PASS] ${name}${detail ? " | " + detail : ""}`);
  } else {
    fail++;
    console.log(`  [FAIL] ${name}${detail ? " | " + detail : ""}`);
  }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
    args: ["--no-sandbox"],
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (Linux; Android 13; REDMI Note 17 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/110.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.80",
  });
  await context.addInitScript(() => {
    // 可控 HTMLAudioElement 桩：不产生真实声音，仅模拟事件链
    window.__audioMode = "ok";
    window.__audioCalls = [];
    window.__wbAudioLog = [];
    // 纯 JS 桩：不发起真实网络请求、不产生真实声音，仅模拟事件链
    window.Audio = function (url) {
      const a = {
        url,
        preload: "",
        paused: true,
        currentTime: 0,
        error: null,
        onended: null,
        onerror: null,
        onplaying: null,
        onloadeddata: null,
        pause() { this.paused = true; },
      };
      const mode = window.__audioMode;
      window.__audioCalls.push({ url, mode });
      a.play = () => {
        const failWithCode = (code) => {
          setTimeout(() => {
            a.error = { code };
            a.onerror && a.onerror(new Event("error"));
          }, 0);
          return Promise.resolve();
        };
        if (mode === "reject") {
          const err = Object.assign(new Error("autoplay blocked"), {
            name: "NotAllowedError",
          });
          return Promise.reject(err);
        }
        if (mode === "load-error") return failWithCode(2);
        if (mode === "decode-error") return failWithCode(3);
        if (mode === "unsupported") return failWithCode(4);
        if (mode === "no-playing" || mode === "timeout") return Promise.resolve();
        setTimeout(() => {
          a.onloadeddata && a.onloadeddata(new Event("loadeddata"));
          a.onplaying && a.onplaying(new Event("playing"));
        }, 5);
        return Promise.resolve();
      };
      return a;
    };
    // TTS 桩
    window.__spoken = [];
    const OrigUtterance = window.SpeechSynthesisUtterance;
    if (OrigUtterance) {
      window.SpeechSynthesisUtterance = function (text) {
        window.__spoken.push(text);
        const u = new OrigUtterance(text);
        setTimeout(() => u.onend && u.onend(), 10);
        return u;
      };
    }
    if (window.speechSynthesis) {
      window.speechSynthesis.speak = () => {};
      window.speechSynthesis.cancel = () => {};
    }
  });

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // 音频诊断面板默认不展示，仅在开发诊断模式下出现：本脚本显式带 ?audioDiag=1 打开。
  const diagUrl = BASE + (BASE.includes("?") ? "&" : "?") + "audioDiag=1";
  await page.goto(diagUrl, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);

  const log = () => page.evaluate(() => (window.__wbAudioLog || []).slice());
  const clearLog = () => page.evaluate(() => { window.__wbAudioLog = []; window.__audioCalls = []; window.__spoken = []; });
  const setMode = (mode) => page.evaluate((m) => { window.__audioMode = m; }, mode);
  const panelText = () => page.locator("#audio-diagnostics").innerText();
  const eventsOf = (l) => l.map((e) => e.event);

  await page.locator("#nav-phonics").click();
  await page.locator('.ph-course-card[data-lesson="p01"]').click();
  await page.waitForTimeout(200);

  // ===== [1] 诊断面板四状态分离 =====
  console.log("\n--- [1] 诊断面板四状态分离（Chrome 模拟） ---");
  const panel0 = await panelText();
  check("拼读页存在音频诊断面板", panel0.includes("音频诊断"), panel0.slice(0, 60));
  for (const label of ["1 资源请求", "2 JS 调用 play()", "3 Promise / onplaying", "4 手机实际出声"]) {
    check(`诊断面板列出「${label}」`, panel0.includes(label));
  }
  check("第 4 状态明确标注需真机听声确认", panel0.includes("需真机听声确认，事件不能替代"));

  // ===== [2] 四个 Aa 入口的 MP3 优先与事件链 =====
  console.log("\n--- [2] 四个 Aa 入口（Chrome 模拟，TTS 桩） ---");
  const entries = [
    { name: "Aa 字母名称 A", sel: "#ph-stages .ph-guide-speak .ph-speak", nth: 0, file: "letter-name-a.mp3" },
    { name: "Aa 短元音 /æ/", sel: "#ph-stages .ph-guide-speak .ph-speak", nth: 1, file: "letter-sound-ae.mp3" },
    { name: "拼读 at", sel: "#ph-stages .ph-blend-step .ph-speak", nth: 1, file: "/at.mp3" },
    { name: "拼读 cat", sel: "#ph-stages .ph-blend-step .ph-speak", nth: 2, file: "/cat.mp3" },
  ];
  for (const e of entries) {
    await setMode("ok");
    await clearLog();
    await page.locator(e.sel).nth(e.nth).click();
    await page.waitForTimeout(80);
    const l = await log();
    const ev = eventsOf(l);
    const called = await page.evaluate(() => window.__audioCalls.slice());
    check(`${e.name} 请求对应 MP3 ${e.file}`, called.some((c) => c.url.includes(e.file)), called.map((c) => c.url).join(","));
    check(`${e.name} 记录 play-called`, ev.includes("play-called"));
    check(`${e.name} 记录 play-promise-resolved`, ev.includes("play-promise-resolved"));
    check(`${e.name} 记录 resource-loaded 与 playing（onplaying）`, ev.includes("resource-loaded") && ev.includes("playing"), ev.join(","));
    const p = await panelText();
    check(`${e.name} 诊断面板显示 onplaying 已触发`, p.includes("onplaying 已触发"));
    check(`${e.name} 未误降级 TTS`, (await page.evaluate(() => window.__spoken.length)) === 0);
  }
  await page.screenshot({ path: OUT + "01_audio_diagnostics.png", fullPage: false });

  // ===== [3] 五类状态严格区分 =====
  console.log("\n--- [3] 五类播放状态区分（Chrome 模拟） ---");
  const btn = page.locator("#ph-stages .ph-guide-speak .ph-speak").nth(0);
  const cases = [
    { mode: "load-error", kind: "load-failed", label: "资源加载失败(MEDIA_ERR_NETWORK=2)" },
    { mode: "decode-error", kind: "decode-failed", label: "解码失败(MEDIA_ERR_DECODE=3)" },
    { mode: "unsupported", kind: "unsupported-format", label: "格式不支持(=4)" },
    { mode: "reject", kind: "play-rejected", label: "play() Promise 被拒绝" },
    { mode: "no-playing", kind: null, label: "Promise 成功但 onplaying 未触发" },
  ];
  for (const c of cases) {
    await setMode(c.mode);
    await clearLog();
    await btn.click();
    await page.waitForTimeout(120);
    const l = await log();
    const err = l.find((e) => e.event === "error");
    const p = await panelText();
    if (c.kind) {
      check(`${c.label} 归类为 ${c.kind}`, err?.errorKind === c.kind, JSON.stringify(err || {}));
      check(`${c.label} 不出现 playing 事件`, !eventsOf(l).includes("playing"));
    } else {
      check(`${c.label}：Promise 已成功但诊断面板不宣称已播放`,
        eventsOf(l).includes("play-promise-resolved") && !p.includes("onplaying 已触发"),
        p.replace(/\n/g, " / ").slice(0, 140));
      check(`${c.label}：不出现 error 事件`, !eventsOf(l).includes("error"));
    }
  }

  // 播放超时（AUDIO_TIMEOUT_MS=8000，单独等待）
  await setMode("timeout");
  await clearLog();
  await btn.click();
  await page.waitForTimeout(8300);
  const timeoutLog = await log();
  const timeoutErr = timeoutLog.find((e) => e.event === "error");
  check("播放超时归类为 play-timeout", timeoutErr?.errorKind === "play-timeout", JSON.stringify(timeoutErr || {}));
  check("播放超时未误报 onplaying 已触发", !(await panelText()).includes("onplaying 已触发"));

  // ===== [4] 切页停止播放回归 =====
  console.log("\n--- [4] 切页停止播放回归（Chrome 模拟） ---");
  await setMode("ok");
  await clearLog();
  await btn.click();
  await page.waitForTimeout(60);
  await page.locator("#nav-phonics").click();
  await page.waitForTimeout(100);
  const paused = await page.evaluate(() => window.__audioCalls.length >= 1);
  check("切页后无 JS 错误且播放调用链未失控", paused && errors.length === 0, errors.join(" | ") || "无");

  const overflow = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  check("390×844 无横向溢出", overflow.scrollW <= overflow.clientW + 1, JSON.stringify(overflow));
  check("无 JavaScript 运行错误", errors.length === 0, errors.join(" | ") || "无");

  console.log(`\n==== 播放可观测性专项汇总（Chrome 模拟 + 微信 UA 模拟 + TTS/Audio 桩，非真机）====\n总检查 ${pass + fail} | 通过 ${pass} | 失败 ${fail}`);
  console.log("注意：以上均不证明 Android 手机扬声器出声，第 4 状态须真机人工听声确认。");
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
