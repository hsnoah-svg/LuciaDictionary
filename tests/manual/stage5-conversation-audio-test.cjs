// 第二阶段第三轮 · 批次B：20 句固定口语 MP3 接入与播放控制回归
// 性质：Chrome 模拟 + 微信 UA 模拟 + HTMLAudioElement 桩 + TTS 桩测试
//       （绝非真实 Android/iOS 微信设备测试，不产生真实声音，不代表手机出声）
// 覆盖：20 个 MP3 / manifest / 路径 / 一一对应；单句、重复、上一句、下一句、
//       连续播放顺序与无重叠、无跳句、主动停止、切页停止、按钮复位、
//       MP3 失败降级、Android TTS 不支持提示、收藏/进度不破坏、iOS TTS 不退化。
const { chromium } = require("playwright");
const fs = require("fs");

const BASE = process.env.BASE_URL || "http://127.0.0.1:54327";
const OUT = process.env.OUT || "screenshots/stage5-conversation/";
fs.mkdirSync(OUT, { recursive: true });

let pass = 0;
let fail = 0;
function check(name, ok, detail = "") {
  if (ok) { pass++; console.log(`  [PASS] ${name}${detail ? " | " + detail : ""}`); }
  else { fail++; console.log(`  [FAIL] ${name}${detail ? " | " + detail : ""}`); }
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
    window.__audioMode = "ok";
    window.__audioCalls = [];
    window.__pauseCalls = [];
    window.__wbAudioLog = [];
    window.__spoken = [];
    window.__liveAudios = 0;
    window.__overlaps = 0;
    window.Audio = function (url) {
      const a = {
        url, preload: "", paused: true, currentTime: 0, error: null, __live: false,
        onended: null, onerror: null, onplaying: null, onloadeddata: null,
        pause() {
          this.paused = true;
          window.__pauseCalls.push(url);
          if (this.__live) { this.__live = false; window.__liveAudios = Math.max(0, window.__liveAudios - 1); }
        },
      };
      const mode = window.__audioMode;
      window.__audioCalls.push({ url, mode });
      a.play = () => {
        const failWithCode = (code) => {
          setTimeout(() => { a.error = { code }; a.onerror && a.onerror(new Event("error")); }, 0);
          return Promise.resolve();
        };
        if (mode === "reject") return Promise.reject(Object.assign(new Error("autoplay blocked"), { name: "NotAllowedError" }));
        if (mode === "load-error") return failWithCode(2);
        if (mode === "decode-error") return failWithCode(3);
        if (mode === "unsupported") return failWithCode(4);
        if (mode === "no-playing" || mode === "timeout") return Promise.resolve();
        if (mode === "no-ending") {
          // 保持在播放中（不触发 onended），用于验证切句/停止/切页时的旧音频清理
          window.__liveAudios++;
          a.__live = true;
          setTimeout(() => {
            a.onloadeddata && a.onloadeddata(new Event("loadeddata"));
            a.onplaying && a.onplaying(new Event("playing"));
          }, 3);
          return Promise.resolve();
        }
        window.__liveAudios++;
        if (window.__liveAudios > 1) window.__overlaps++;
        a.__live = true;
        setTimeout(() => {
          a.onloadeddata && a.onloadeddata(new Event("loadeddata"));
          a.onplaying && a.onplaying(new Event("playing"));
        }, 3);
        // 模拟正常播放结束，驱动连续播放按 onended 逐句推进
        setTimeout(() => {
          if (a.__live) { a.__live = false; window.__liveAudios = Math.max(0, window.__liveAudios - 1); }
          a.onended && a.onended(new Event("ended"));
        }, 25);
        return Promise.resolve();
      };
      return a;
    };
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
  const dialogs = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);

  const calls = () => page.evaluate(() => (window.__audioCalls || []).slice());
  const spoken = () => page.evaluate(() => (window.__spoken || []).slice());
  const log = () => page.evaluate(() => (window.__wbAudioLog || []).slice());
  const pauseCount = () => page.evaluate(() => (window.__pauseCalls || []).length);
  const clear = () => page.evaluate(() => {
    window.__audioCalls = []; window.__pauseCalls = []; window.__spoken = [];
    window.__wbAudioLog = []; window.__overlaps = 0; window.__liveAudios = 0;
  });
  const setMode = (m) => page.evaluate((x) => { window.__audioMode = x; }, m);
  const filesOf = async () => (await calls()).map((c) => c.url.split("/").pop());

  await page.locator("#nav-kids-fun").click();
  await page.locator("#kf-tab-conversation").click();
  await page.locator('.kc-topic-card[data-topic="t01"]').click();
  await page.waitForTimeout(200);

  // ===== [1] 20 个 MP3 / manifest / 路径 / 一一对应 =====
  console.log("\n--- [1] 20 句资源与 manifest（Chrome 模拟） ---");
  const manifest = await page.evaluate(async () => {
    const r = await fetch("/assets/audio-manifest.json");
    return { status: r.status, data: await r.json() };
  });
  check("audio-manifest.json 请求 200", manifest.status === 200);
  const conversationKeys = Object.keys(manifest.data.entries).filter((k) => k.startsWith("conversation."));
  check("manifest 登记 20 个口语句条目", conversationKeys.length === 20, String(conversationKeys.length));
  const curriculum = await page.evaluate(async () => {
    const r = await fetch("/assets/conversation-curriculum.json");
    return await r.json();
  });
  const expected = [];
  for (const id of ["t01", "t05"]) {
    const topic = curriculum.detailed_topics.find((t) => t.id === id);
    topic.dialogue.forEach((d, i) => expected.push({ id, i: i + 1, text: d.en, file: `${id}-${String(i + 1).padStart(2, "0")}.mp3`, key: `conversation.${id}.${String(i + 1).padStart(2, "0")}` }));
  }
  let mappingOk = true, httpOk = true;
  const httpRows = [];
  for (const e of expected) {
    const entry = manifest.data.entries[e.key];
    if (!entry || entry.text !== e.text || entry.lineIndex !== e.i || !entry.file.endsWith(e.file)) mappingOk = false;
    const r = await page.evaluate(async (f) => {
      const res = await fetch("/assets/audio/" + f);
      return { status: res.status, size: (await res.arrayBuffer()).byteLength };
    }, entry ? entry.file : "");
    httpRows.push({ key: e.key, file: e.file, status: r.status, size: r.size });
    if (r.status !== 200 || r.size < 1000) httpOk = false;
  }
  check("20 句原文 / key / 文件名一一对应（逐字一致）", mappingOk);
  check("20 个 MP3 全部 HTTP 200 且非空", httpOk, `${httpRows.filter((r) => r.status === 200).length}/20`);
  check("文件名唯一无重复", new Set(expected.map((e) => e.file)).size === 20);
  fs.writeFileSync(OUT + "conversation-mp3-http.json", JSON.stringify(httpRows, null, 2));

  // ===== [2] 单句播放 / 重复播放 =====
  console.log("\n--- [2] 单句与重复播放（Chrome 模拟） ---");
  await clear();
  await page.locator("#kc-play-line").click();
  await page.waitForTimeout(120);
  check("第 1 句走 MP3 t01-01.mp3",
    (await filesOf()).join(",") === "t01-01.mp3" && (await spoken()).length === 0,
    (await filesOf()).join(","));
  await clear();
  await page.locator("#kc-repeat-line").click();
  await page.waitForTimeout(120);
  check("再听一次仍走同一 MP3", (await filesOf()).join(",") === "t01-01.mp3", (await filesOf()).join(","));

  // ===== [3] 上一句 / 下一句（快速切换无旧音频残留） =====
  console.log("\n--- [3] 上下句快速切换（Chrome 模拟） ---");
  await clear();
  await setMode("no-ending");
  await page.locator("#kc-play-line").click();
  await page.waitForTimeout(80);
  await page.locator("#kc-next-line").click();
  await page.waitForTimeout(60);
  check("下一句先停止仍在播放的旧音频", (await pauseCount()) >= 1, `pause=${await pauseCount()}`);
  await setMode("ok");
  await clear();
  await page.locator("#kc-play-line").click();
  await page.waitForTimeout(120);
  check("下一句播放 t01-02.mp3", (await filesOf()).join(",").endsWith("t01-02.mp3"), (await filesOf()).join(","));
  await clear();
  await setMode("no-ending");
  await page.locator("#kc-play-line").click();
  await page.waitForTimeout(80);
  await page.locator("#kc-prev-line").click();
  await page.waitForTimeout(60);
  check("上一句先停止仍在播放的旧音频", (await pauseCount()) >= 1, `pause=${await pauseCount()}`);
  await setMode("ok");
  await clear();
  await page.locator("#kc-play-line").click();
  await page.waitForTimeout(120);
  check("返回后播放 t01-01.mp3", (await filesOf()).join(",").endsWith("t01-01.mp3"), (await filesOf()).join(","));

  // ===== [4] 收藏 / 学习进度 / 重点句 TTS 不退化 =====
  console.log("\n--- [4] 收藏、进度与 iOS 原有 TTS（Chrome 模拟） ---");
  const favBefore = await page.locator("#kc-fav-line").innerText();
  await page.locator("#kc-fav-line").click();
  await page.waitForTimeout(80);
  check("收藏功能未被破坏", (await page.locator("#kc-fav-line").innerText()) !== favBefore);
  const learnBefore = await page.locator("#kc-learn-line").innerText();
  await page.locator("#kc-learn-line").click();
  await page.waitForTimeout(80);
  check("已学标记（学习进度保存）未被破坏", (await page.locator("#kc-learn-line").innerText()) !== learnBefore);
  await clear();
  await page.locator(".kc-key-btn").first().click();
  await page.waitForTimeout(120);
  check("重点句等动态/未覆盖内容仍走 TTS",
    (await calls()).length === 0 && (await spoken()).length === 1,
    `calls=${(await calls()).length} spoken=${(await spoken()).join(",")}`);

  // ===== [5] 连续播放：顺序、无重叠、无跳句、按钮复位 =====
  console.log("\n--- [5] 完整对话连续播放（Chrome 模拟） ---");
  await page.locator("#kc-mode-full").click();
  await page.waitForTimeout(100);
  await clear();
  await page.locator("#kc-play-all").click();
  await page.waitForTimeout(6000);
  const seq = await filesOf();
  const expectedSeq = expected.filter((e) => e.id === "t01").map((e) => e.file);
  check("连续播放严格按原句顺序 10 句",
    JSON.stringify(seq) === JSON.stringify(expectedSeq),
    `实际 ${seq.length} 句: ${seq.join(" → ")}`);
  check("连续播放无跳句、无重复句", seq.length === 10 && new Set(seq).size === 10);
  check("连续播放无两句音频重叠",
    (await page.evaluate(() => window.__overlaps)) === 0,
    `overlaps=${await page.evaluate(() => window.__overlaps)}`);
  const allBtn = page.locator("#kc-play-all");
  check("连续播放结束后按钮状态复位",
    (await allBtn.getAttribute("data-playing")) === "false" && (await allBtn.innerText()).includes("播放完整对话"),
    `playing=${await allBtn.getAttribute("data-playing")} text=${await allBtn.innerText()}`);
  await page.screenshot({ path: OUT + "01_play_all_sequence.png", fullPage: false });

  // ===== [6] 主动停止 =====
  console.log("\n--- [6] 主动停止（Chrome 模拟） ---");
  await clear();
  await setMode("no-ending");
  await page.locator("#kc-play-all").click();
  await page.waitForTimeout(300);
  const beforeStop = (await calls()).length;
  await page.locator("#kf-conversation-view .kc-line-btn", { hasText: "停止播放" }).click();
  await page.waitForTimeout(400);
  const afterStop = (await calls()).length;
  check("点击停止后不再有新音频播放", afterStop === beforeStop, `before=${beforeStop} after=${afterStop}`);
  check("点击停止后按钮复位", (await allBtn.getAttribute("data-playing")) === "false");
  check("点击停止后有 pause 调用（旧音频被清理）", (await pauseCount()) >= 1, `pause=${await pauseCount()}`);
  await setMode("ok");

  // ===== [7] 切页停止 =====
  console.log("\n--- [7] 切换页面后停止播放（Chrome 模拟） ---");
  await clear();
  await setMode("no-ending");
  await page.locator("#kc-play-all").click();
  await page.waitForTimeout(300);
  const beforeNav = (await calls()).length;
  await page.locator("#nav-vocab").click();
  await page.waitForTimeout(500);
  check("切页后无后台音频继续播放", (await calls()).length === beforeNav,
    `before=${beforeNav} after=${(await calls()).length}`);
  check("切页后调用停止（pause 证据）", (await pauseCount()) >= 1, `pause=${await pauseCount()}`);
  await setMode("ok");

  // ===== [8] MP3 失败降级与 Android TTS 不支持提示 =====
  console.log("\n--- [8] MP3 失败降级 / Android TTS 不支持（Chrome 模拟） ---");
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("#nav-kids-fun").click();
  await page.locator("#kf-tab-conversation").click();
  await page.locator('.kc-topic-card[data-topic="t01"]').click();
  await page.waitForTimeout(150);
  await clear();
  await setMode("load-error");
  await page.locator("#kc-play-line").click();
  await page.waitForTimeout(180);
  let l = (await log()).map((e) => e.event);
  check("MP3 失败触发 error + tts-fallback", l.includes("error") && l.includes("tts-fallback"), l.join(" → "));
  check("降级朗读的是完整原句（不改写）",
    (await spoken()).length === 1 && (await spoken())[0] === expected[0].text,
    (await spoken()).join(","));
  const warn = await page.locator("#kc-speak-status-line").innerText();
  check("单句失败后仍保留明确的 MP3→TTS 降级痕迹（不伪装 MP3 成功）",
    warn.includes("本机语音") || warn.includes("MP3 暂不可用"), warn.slice(0, 80));
  await setMode("ok");

  // Android：移除 TTS API 后 MP3 也失败，连续播放应停止且按钮复位
  await page.evaluate(() => {
    try {
      Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
      Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
    } catch (e) { window.__ttsRemoveError = String(e); }
  });
  await page.locator("#kc-mode-full").click();
  await page.waitForTimeout(80);
  await clear();
  dialogs.length = 0;
  await setMode("load-error");
  await page.locator("#kc-play-all").click();
  await page.waitForTimeout(500);
  check("Android 不支持 TTS 时显示明确提示（不伪装成功）",
    dialogs.some((m) => m.includes("当前浏览器不支持朗读")), dialogs.join(" | "));
  check("Android 不支持 TTS 时连续播放已停止且按钮复位",
    (await page.locator("#kc-play-all").getAttribute("data-playing")) === "false");
  check("Android 不支持 TTS 时未继续朗读后续句子",
    (await calls()).length <= 1, `calls=${(await calls()).length}`);
  await page.screenshot({ path: OUT + "02_android_failure.png", fullPage: false });

  console.log("\n--- [9] 运行时错误 ---");
  check("无页面 JS 错误", errors.length === 0, errors.join(" | "));

  console.log(`\n=== 批次B 口语专项结果: ${pass} PASS / ${fail} FAIL ===`);
  console.log("注意：以上均为 Chrome 模拟 + 微信 UA 模拟 + Audio/TTS 桩，不证明真机扬声器出声。");
  await browser.close();
  process.exit(fail === 0 ? 0 : 1);
})();
