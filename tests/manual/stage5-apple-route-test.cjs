// 第二阶段第三轮 · 批次A：APPLE 发音修复与 Aa 例词音频路由回归
// 性质：Chrome 模拟 + 微信 UA 模拟 + HTMLAudioElement 桩 + TTS 桩测试
//       （绝非真实 REDMI / Android 微信设备测试，不产生真实声音，不代表手机出声）
// 覆盖：字母名称 A、短元音 /æ/、at、cat、apple 五项；
//       音频映射 / manifest 登记 / 资源路径 / MP3 优先 / 失败降级 /
//       Android TTS 不支持提示 / 无重复播放 / iOS 原有 TTS 未退化 /
//       儿童词汇页 apple 独立入口统一路由。
const { chromium } = require("playwright");
const fs = require("fs");

const BASE = process.env.BASE_URL || "http://127.0.0.1:54327";
const OUT = process.env.OUT || "screenshots/stage5-apple/";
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

const FIXED_KEYS = [
  "phonics.p01.letterName",
  "phonics.p01.letterSound",
  "phonics.p01.at",
  "phonics.p01.cat",
  "phonics.p01.apple",
];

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
        pause() { this.paused = true; window.__pauseCalls.push(url); },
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
          return Promise.reject(Object.assign(new Error("autoplay blocked"), { name: "NotAllowedError" }));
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
  const dialogs = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);

  const calls = () => page.evaluate(() => (window.__audioCalls || []).slice());
  const spoken = () => page.evaluate(() => (window.__spoken || []).slice());
  const log = () => page.evaluate(() => (window.__wbAudioLog || []).slice());
  const clear = () => page.evaluate(() => {
    window.__audioCalls = []; window.__pauseCalls = []; window.__spoken = [];
    window.__wbAudioLog = [];
  });
  const setMode = (m) => page.evaluate((x) => { window.__audioMode = x; }, m);

  // ===== [1] manifest 与资源路径 =====
  console.log("\n--- [1] manifest 登记与资源路径（Chrome 模拟） ---");
  const manifest = await page.evaluate(async () => {
    const r = await fetch("/assets/audio-manifest.json");
    return { status: r.status, data: await r.json() };
  });
  check("audio-manifest.json 请求 200", manifest.status === 200);
  const entries = manifest.data.entries || {};
  for (const key of FIXED_KEYS) {
    check(`manifest 登记 ${key}`, Boolean(entries[key]), entries[key] ? entries[key].file : "缺失");
  }
  check("manifest 仍保留 ant/cat/map 既有条目",
    Boolean(entries["phonics.p01.ant"] && entries["phonics.p01.cat"] && entries["phonics.p01.map"]));
  check("apple 条目指向 apple.mp3", entries["phonics.p01.apple"]?.file === "phonics/p01/apple.mp3");
  const appleHttp = await page.evaluate(async () => {
    const r = await fetch("/assets/audio/phonics/p01/apple.mp3");
    return { status: r.status, type: r.headers.get("content-type"), size: (await r.arrayBuffer()).byteLength };
  });
  check("apple.mp3 资源路径有效（HTTP 200）", appleHttp.status === 200 && appleHttp.size > 1000,
    `HTTP ${appleHttp.status} / ${appleHttp.size}B / ${appleHttp.type}`);

  // ===== [2] 拼读页五项映射 =====
  console.log("\n--- [2] Aa 自然拼读页五项音频映射（Chrome 模拟） ---");
  await page.locator("#nav-phonics").click();
  await page.locator('.ph-course-card[data-lesson="p01"]').click();
  await page.waitForTimeout(200);
  const targets = await page.locator(".ph-speak").evaluateAll((els) => els.map((e) => e.dataset.speakTarget));
  for (const key of ["phonics.p01.letterName", "phonics.p01.letterSound", "phonics.p01.at", "phonics.p01.cat", "phonics.p01.apple"]) {
    check(`拼读页存在目标 ${key}`, targets.includes(key), "");
  }
  const appleCard = page.locator(".ph-example").filter({ has: page.locator(".ph-example-word", { hasText: /^apple$/ }) });
  check("APPLE 例词卡片存在", (await appleCard.count()) === 1);
  const appleBtnTarget = await appleCard.locator(".ph-speak").getAttribute("data-speak-target");
  check("APPLE 卡片朗读按钮绑定 phonics.p01.apple", appleBtnTarget === "phonics.p01.apple", appleBtnTarget || "");

  // ===== [3] MP3 优先策略（五项逐一） =====
  console.log("\n--- [3] MP3 优先策略（Chrome 模拟） ---");
  for (const item of [
    { name: "字母名称 A", key: "phonics.p01.letterName", file: "letter-name-a.mp3" },
    { name: "短元音 /æ/", key: "phonics.p01.letterSound", file: "letter-sound-ae.mp3" },
    { name: "at", key: "phonics.p01.at", file: "at.mp3" },
    { name: "cat", key: "phonics.p01.cat", file: "cat.mp3" },
    { name: "apple", key: "phonics.p01.apple", file: "apple.mp3" },
  ]) {
    await clear();
    await page.locator(`.ph-speak[data-speak-target="${item.key}"]`).first().click();
    await page.waitForTimeout(120);
    const c = await calls();
    const s = await spoken();
    check(`${item.name} 走 MP3 而非 TTS`,
      c.length === 1 && c[0].url.endsWith(item.file) && s.length === 0,
      `calls=${c.map((x) => x.url.split("/").pop()).join(",")} spoken=${s.join(",")}`);
    const l = (await log()).map((e) => e.event);
    check(`${item.name} 事件链含 play-called / play-promise-resolved / playing`,
      l.includes("play-called") && l.includes("play-promise-resolved") && l.includes("playing"),
      l.join(" → "));
  }
  await page.screenshot({ path: OUT + "01_apple_mp3_route.png", fullPage: false });

  // ===== [4] apple MP3 失败时的安全 TTS 降级 =====
  console.log("\n--- [4] apple MP3 失败降级（Chrome 模拟） ---");
  await clear();
  await setMode("load-error");
  await appleCard.locator(".ph-speak").click();
  await page.waitForTimeout(150);
  let l = (await log()).map((e) => e.event);
  let s = await spoken();
  check("apple MP3 加载失败触发 error 事件", l.includes("error"), l.join(" → "));
  check("apple MP3 加载失败触发 tts-fallback", l.includes("tts-fallback"), l.join(" → "));
  check("apple 降级朗读完整单词 apple（不是 IPA / 字母名）", s.length === 1 && s[0] === "apple", s.join(","));
  await setMode("ok");

  // ===== [5] Android 微信 TTS 不支持时的明确提示 =====
  console.log("\n--- [5] Android TTS 不支持提示（Chrome 模拟） ---");
  await page.evaluate(() => {
    try {
      Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
      Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
    } catch (e) { window.__ttsRemoveError = String(e); }
  });
  await clear();
  dialogs.length = 0;
  await setMode("load-error");
  await appleCard.locator(".ph-speak").click();
  await page.waitForTimeout(180);
  check("Android 不支持 TTS 时显示明确提示（不伪装成功）",
    dialogs.some((m) => m.includes("当前浏览器不支持朗读")),
    dialogs.join(" | "));
  check("Android 不支持 TTS 时未误报播放成功",
    (await log()).some((e) => e.event === "error"), "");
  await setMode("ok");
  await page.screenshot({ path: OUT + "02_android_tts_unsupported.png", fullPage: false });

  // ===== [6] 无重复播放 / 旧音频残留 =====
  console.log("\n--- [6] 切页与重复点击无旧音频残留（Chrome 模拟） ---");
  // 恢复 TTS 环境后重新加载页面，保证后续用例在干净状态
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("#nav-phonics").click();
  await page.locator('.ph-course-card[data-lesson="p01"]').click();
  await page.waitForTimeout(150);
  await clear();
  const appleBtn = page.locator('.ph-speak[data-speak-target="phonics.p01.apple"]').first();
  await appleBtn.click();
  await appleBtn.click();
  await page.waitForTimeout(120);
  check("重复点击 apple 不产生叠加播放",
    (await calls()).length === 2 && (await page.evaluate(() => window.__pauseCalls.length)) >= 1,
    `calls=${(await calls()).length} pause=${await page.evaluate(() => window.__pauseCalls.length)}`);
  await clear();
  await appleBtn.click();
  await page.waitForTimeout(80);
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(120);
  check("切页后调用 stopLearningAudio（无后台音频残留）",
    (await page.evaluate(() => window.__pauseCalls.length)) >= 1,
    `pause=${await page.evaluate(() => window.__pauseCalls.length)}`);

  // ===== [7] 儿童词汇页 apple 独立入口 + iOS 原有 TTS 未退化 =====
  console.log("\n--- [7] 儿童词汇页 apple 统一路由 & iOS 原有 TTS（Chrome 模拟） ---");
  await clear();
  const appleVocab = page.locator('.kv-card[data-word="apple"]');
  check("儿童词汇页存在 apple 词条卡片", (await appleVocab.count()) === 1);
  if (await appleVocab.count()) {
    await appleVocab.locator(".kv-speak").click();
    await page.waitForTimeout(150);
    const c = await calls();
    check("词汇页 apple 发音按钮也走同一 MP3（不遗漏 TTS 分支）",
      c.length === 1 && c[0].url.endsWith("apple.mp3") && (await spoken()).length === 0,
      `calls=${c.map((x) => x.url.split("/").pop()).join(",")}`);
  }
  const otherWord = await page.locator("#kv-list .kv-card").evaluateAll((els) => {
    const fixed = ["apple", "cat", "ant", "map", "at"];
    const hit = els.find((e) => !fixed.includes((e.dataset.word || "").toLowerCase()));
    return hit ? hit.dataset.word : null;
  });
  check("存在未覆盖 MP3 的普通词条用于 TTS 回归", Boolean(otherWord), otherWord || "");
  if (otherWord) {
    await clear();
    await page.locator(`.kv-card[data-word="${otherWord}"] .kv-speak`).click();
    await page.waitForTimeout(150);
    const s = await spoken();
    const c = await calls();
    check(`${otherWord} 仍走原有浏览器 TTS（iOS 路径未退化）`,
      s.length === 1 && s[0] === otherWord && c.length === 0,
      `spoken=${s.join(",")} calls=${c.length}`);
    await clear();
    await page.locator(`.kv-card[data-word="${otherWord}"] .kv-speak-ex`).click();
    await page.waitForTimeout(150);
    check("动态例句朗读仍走 TTS（未被错误映射到固定 MP3）",
      (await calls()).length === 0 && (await spoken()).length === 1, "");
  }
  await page.screenshot({ path: OUT + "03_vocab_apple_and_tts.png", fullPage: false });

  // ===== [8] 控制台错误 =====
  console.log("\n--- [8] 运行时错误 ---");
  check("无页面 JS 错误", errors.length === 0, errors.join(" | "));

  console.log(`\n=== 批次A 专项结果: ${pass} PASS / ${fail} FAIL ===`);
  await browser.close();
  process.exit(fail === 0 ? 0 : 1);
})();
