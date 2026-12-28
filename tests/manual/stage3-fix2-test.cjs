// 阶段3 第二阶段第一批定点修复专项 DOM 测试（BUG-01 / BUG-02 / BUG-03）
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL || "http://127.0.0.1:54327";
const OUT = "screenshots/stage3-fix2/";
const fs = require("fs");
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
      "Mozilla/5.0 (Linux; Android 13; vivo iQOO) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/110.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.81",
  });
  await context.addInitScript(() => {
    window.__spoken = [];
    window.__audioUrls = [];
    window.__audioFail = false;
    window.__alerts = [];
    window.alert = (msg) => window.__alerts.push(msg);
    const NativeAudio = window.Audio;
    window.Audio = function (url) {
      window.__audioUrls.push(url);
      const a = new NativeAudio(url);
      a.play = () => {
        if (window.__audioFail) {
          setTimeout(() => a.onerror && a.onerror(new Error("simulated")), 0);
          return Promise.resolve();
        }
        return Promise.resolve();
      };
      return a;
    };
    const OrigUtterance = window.SpeechSynthesisUtterance;
    window.SpeechSynthesisUtterance = function (text) {
      window.__spoken.push(text);
      const u = new OrigUtterance(text);
      setTimeout(() => u.onend && u.onend(), 10);
      return u;
    };
    if (window.speechSynthesis) {
      window.speechSynthesis.speak = () => {};
      window.speechSynthesis.cancel = () => {};
    }
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);

  const spoken = () => page.evaluate(() => window.__spoken.slice());
  const audioUrls = () => page.evaluate(() => window.__audioUrls.slice());
  const resetSpy = () =>
    page.evaluate(() => {
      window.__spoken = [];
      window.__audioUrls = [];
    });

  // ===== BUG-01 Aa 字母名称与字母音 =====
  await page.locator("#nav-phonics").click();
  await page.locator('.ph-course-card[data-lesson="p01"]').click();
  await page.waitForTimeout(200);
  const guideBtns = page.locator("#ph-stages .ph-guide-speak .ph-speak");
  check("Aa 第3环节提供字母名称与字母音两个按钮", (await guideBtns.count()) === 2);
  const nameAria = await guideBtns.nth(0).getAttribute("aria-label");
  const soundAria = await guideBtns.nth(1).getAttribute("aria-label");
  check("字母名称 aria-label 描述 /eɪ/", nameAria.includes("/eɪ/"), nameAria);
  check("字母音 aria-label 描述 /æ/", soundAria.includes("/æ/"), soundAria);
  await resetSpy();
  await guideBtns.nth(0).click();
  await page.waitForTimeout(80);
  check("字母名称播放 letter-name-a.mp3", (await audioUrls()).some((u) => u.includes("letter-name-a.mp3")), (await audioUrls()).join(","));
  await resetSpy();
  await guideBtns.nth(1).click();
  await page.waitForTimeout(80);
  check("字母音播放 letter-sound-ae.mp3", (await audioUrls()).some((u) => u.includes("letter-sound-ae.mp3")), (await audioUrls()).join(","));
  check("字母音未播放字母名称音频", !(await audioUrls()).some((u) => u.includes("letter-name-a.mp3")));
  check("字母音未把 æ 交给 TTS", !(await spoken()).includes("æ"));

  // 第5环节拼读步骤
  await resetSpy();
  const blendBtns = page.locator("#ph-stages .ph-blend-step .ph-speak");
  check("Aa 第5环节有3个拼读发音按钮", (await blendBtns.count()) === 3);
  const step0Target = await blendBtns.nth(0).getAttribute("data-speak-target");
  check("拼读步骤 a 目标为 phonics.p01.letterSound", step0Target === "phonics.p01.letterSound", step0Target);
  await blendBtns.nth(0).click();
  await page.waitForTimeout(80);
  check("拼读 a 播放短元音 MP3 而非字母名", (await audioUrls()).some((u) => u.includes("letter-sound-ae.mp3")));
  await blendBtns.nth(1).click();
  await page.waitForTimeout(80);
  check("拼读 at 播放 at.mp3", (await audioUrls()).some((u) => u.includes("/at.mp3")));
  await blendBtns.nth(2).click();
  await page.waitForTimeout(80);
  check("拼读 cat 播放 cat.mp3", (await audioUrls()).some((u) => u.includes("/cat.mp3")));
  check("第5环节未向 TTS 传 IPA 字符", !(await spoken()).some((s) => ["æ", "b", "k"].includes(s)), JSON.stringify(await spoken()));

  await page.screenshot({ path: OUT + "01_aa_audio_guide.png", fullPage: false });

  // Bb / Cc 拼读步骤与第7环节
  await page.locator("#ph-back").click();
  await page.locator('.ph-course-card[data-lesson="p02"]').click();
  await page.waitForTimeout(150);
  await resetSpy();
  await page.locator("#ph-stages .ph-blend-step .ph-speak").nth(0).click();
  await page.waitForTimeout(80);
  check("Bb 拼读 b 使用 ball 提示而非字母名 B 或 IPA", (await spoken()).includes("ball") && !(await spoken()).includes("b"), JSON.stringify(await spoken()));
  const ariaB = await page.locator("#ph-stages .ph-blend-step .ph-speak").nth(0).getAttribute("aria-label");
  check("Bb 拼读按钮 aria-label 含 /b/", ariaB.includes("/b/"), ariaB);
  await resetSpy();
  const p02Reads = page.locator("#ph-stages .ph-readalong .ph-speak");
  check("Bb 第7环节音素比较题不再朗读课程编号", (await p02Reads.count()) >= 1);
  await p02Reads.first().click();
  await page.waitForTimeout(80);
  check("Bb 对比辨音提示使用 ball/pen 安全文本", !(await spoken()).includes("p02"), JSON.stringify(await spoken()));

  await page.locator("#ph-back").click();
  await page.locator('.ph-course-card[data-lesson="p03"]').click();
  await page.waitForTimeout(150);
  await resetSpy();
  await page.locator("#ph-stages .ph-blend-step .ph-speak").nth(0).click();
  await page.waitForTimeout(80);
  check("Cc 拼读 c 使用 cat 提示而非字母名 C 或 IPA", (await spoken()).includes("cat") && !(await spoken()).includes("k"), JSON.stringify(await spoken()));

  // ===== BUG-02 TTS 不可用与音频加载失败降级 =====
  await page.evaluate(() => {
    window.__audioFail = true;
  });
  await page.locator("#ph-back").click();
  await page.locator('.ph-course-card[data-lesson="p01"]').click();
  await resetSpy();
  await page.locator("#ph-stages .ph-guide-speak .ph-speak").nth(1).click();
  await page.waitForTimeout(120);
  check("Aa 音频加载失败时降级到安全 TTS 文本", (await spoken()).includes("cat"), JSON.stringify(await spoken()));
  await page.evaluate(() => {
    window.__audioFail = false;
  });

  const p2 = await context.newPage();
  await p2.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    window.__alerts = [];
    window.alert = (m) => window.__alerts.push(m);
  });
  await p2.goto(BASE, { waitUntil: "networkidle" });
  await p2.locator("#nav-kids-fun").click();
  await p2.locator("#kf-tab-conversation").click();
  await p2.locator('.kc-topic-card[data-topic="t01"]').click();
  await p2.locator("#kc-play-line").click();
  await p2.waitForTimeout(150);
  const noTts = await p2.locator("#kc-speak-status-line").innerText();
  const noTtsAlerts = await p2.evaluate(() => window.__alerts || []);
  const noTtsAudio = await p2.evaluate(() => window.__audioUrls || []);
  // 方案C：固定口语 20 句已改为 MP3 优先，Android 无 TTS 时不应再弹「不支持朗读」。
  check(
    "Android 无 TTS 时固定 MP3 仍可播放且不弹「不支持朗读」",
    noTtsAudio.some((u) => u.includes("t01-01.mp3")) &&
      !noTtsAlerts.some((m) => m.includes("不支持朗读")) &&
      !noTts.includes("不支持朗读"),
    `audio=${noTtsAudio.length} alerts=${JSON.stringify(noTtsAlerts)} status=${noTts}`,
  );
  // MP3 也失败时仍须给出明确提示，不静默、不伪装成功。
  await p2.evaluate(() => { window.__audioFail = true; window.__alerts = []; });
  await p2.locator("#kc-repeat-line").click();
  await p2.waitForTimeout(200);
  const failAlerts = await p2.evaluate(() => window.__alerts || []);
  check("MP3 与 TTS 均不可用时给出明确降级提示",
    failAlerts.some((m) => m.includes("当前浏览器不支持朗读")),
    JSON.stringify(failAlerts));
  await p2.close();

  // ===== BUG-03 测验答案判定与保存解耦 =====
  await page.evaluate(() => {
    const words = [
      { w: "keep", m: "保持", t: 1 },
      { w: "hands", m: "手", t: 2 },
      { w: "your", m: "你的", t: 3 },
      { w: "yourself", m: "你自己", t: 4 },
      { w: "to", m: "到", t: 5 },
    ];
    localStorage.setItem("lucia-wordbook", JSON.stringify(words));
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("#nav-quiz").click();
  await page.waitForTimeout(200);
  for (const word of ["keep", "hands", "your", "yourself", "to"]) {
    const opt = page.locator(`.quiz-opt[data-word="${word}"]`);
    if (await opt.count()) {
      await opt.click();
      await page.waitForTimeout(150);
      const marked = await opt.evaluate((e) => e.classList.contains("correct") || e.classList.contains("wrong"));
      check(`测验中 ${word} 选项有即时判定反馈`, marked);
      await page.locator("#quiz-skip-btn").click();
      await page.waitForTimeout(100);
    }
  }

  // 保存失败场景：localStorage.setItem 抛错，正确答案仍显示 correct
  await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    window.__origSetItem = orig;
    Storage.prototype.setItem = function (k, v) {
      if (k === "lucia-wordbook") throw new Error("QuotaExceededError");
      return orig.call(this, k, v);
    };
  });
  await page.locator("#nav-quiz").click();
  await page.waitForTimeout(150);
  const firstOpt = page.locator(".quiz-opt").first();
  const promptText = await page.locator(".quiz-q").innerText();
  const optWord = await firstOpt.getAttribute("data-word");
  const isRead = promptText.includes("的英文是");
  // 找到正确选项：读题模式下按词库释义对应；听音模式下点击任意选项验证有判定即可
  await firstOpt.click();
  await page.waitForTimeout(200);
  const hasFeedback = await firstOpt.evaluate((e) => e.classList.contains("correct") || e.classList.contains("wrong"));
  const notice = await page.locator(".quiz-save-notice").innerText();
  check("保存失败仍有即时答案判定", hasFeedback, `word=${optWord} read=${isRead}`);
  check("保存失败单独显示温和提示而非误导答错", notice.includes("未能保存学习记录") && notice.includes("不受影响"), notice);
  await page.screenshot({ path: OUT + "02_quiz_save_failure.png", fullPage: false });
  await page.evaluate(() => { Storage.prototype.setItem = window.__origSetItem; });

  const overflow = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  check("390×844 无横向溢出", overflow.scrollW <= overflow.clientW + 1, JSON.stringify(overflow));
  check("无 JavaScript 运行错误", errors.length === 0, errors.join(" | ") || "无");

  console.log(`\n==== 第二阶段第一批专项汇总 ====\n总检查 ${pass + fail} | 通过 ${pass} | 失败 ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
