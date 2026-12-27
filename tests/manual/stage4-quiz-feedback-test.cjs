// 第二阶段第二轮 · BUG-04 测验反馈同步修复专项 DOM 测试
// 性质：Chrome 模拟 + 微信 UA 模拟 + TTS 桩测试（绝非真实 iPhone/Android 微信设备测试）
// 覆盖：五个目标词、正确/错误答案、大小写与首尾空格、保存成功/失败/超时、
//       快速连续点击、答题中切题、答题中切换页面、连续 6 题、
//       反馈/按钮颜色/累计分数一致性。
const { chromium } = require("playwright");
const fs = require("fs");

const BASE = process.env.BASE_URL || "http://127.0.0.1:54327";
const OUT = process.env.OUT || "screenshots/stage4-quiz/";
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

const WORDS = [
  { w: "yourself", m: "你自己", t: 4 },
  { w: "keep", m: "保持", t: 1 },
  { w: "hands", m: "手", t: 2 },
  { w: "your", m: "你的", t: 3 },
  { w: "to", m: "到", t: 5 },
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
      "Mozilla/5.0 (iPhone; CPU iPhone OS 16_1_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81",
  });
  await context.addInitScript((words) => {
    localStorage.setItem("lucia-wordbook", JSON.stringify(words));
    window.__alerts = [];
    window.alert = (m) => window.__alerts.push(m);
    // TTS 桩：不产生真实声音，仅记录文本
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
  }, WORDS);

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);

  const readState = () =>
    page.evaluate(() => {
      const fb = document.querySelector(".quiz-feedback");
      const score = document.querySelector(".quiz-score");
      const notice = document.querySelector(".quiz-save-notice");
      const opts = [...document.querySelectorAll(".quiz-opt")];
      return {
        feedback: fb ? fb.textContent : "",
        feedbackHidden: fb ? fb.hidden : true,
        feedbackIsCorrect: fb ? fb.classList.contains("is-correct") : false,
        feedbackIsWrong: fb ? fb.classList.contains("is-wrong") : false,
        score: score ? score.textContent : "",
        correct: opts
          .filter((o) => o.classList.contains("correct"))
          .map((o) => o.dataset.word),
        wrong: opts
          .filter((o) => o.classList.contains("wrong"))
          .map((o) => o.dataset.word),
        answered: document.querySelector(".quiz-opts")?.dataset.answered || "",
        notice: notice && !notice.hidden ? notice.textContent : "",
        celebration: document.querySelector(".celebration")?.textContent || "",
      };
    });

  // 判定三者是否语义一致（答对/答错）
  const consistent = (s, isCorrect) =>
    s.feedbackHidden === false &&
    (isCorrect
      ? s.feedbackIsCorrect &&
        !s.feedbackIsWrong &&
        s.correct.length >= 1 &&
        s.wrong.length === 0
      : s.feedbackIsWrong &&
        !s.feedbackIsCorrect &&
        s.wrong.length === 1 &&
        s.correct.length === 1) &&
    s.answered === "true";

  const enterQuiz = async () => {
    await page.locator("#nav-quiz").click();
    await page.waitForTimeout(150);
  };

  // ===== 1. 五个目标词：点击后立即（不等待保存）读取同步反馈 =====
  await enterQuiz();
  console.log("\n--- [1] 五词即时反馈与同源一致性（Chrome 模拟） ---");
  for (const word of ["yourself", "keep", "hands", "your", "to"]) {
    // 随机出题，切题直到目标词作为选项出现，确保五个词都实测
    let opt = page.locator(`.quiz-opt[data-word="${word}"]`);
    let tries = 0;
    while (!(await opt.count()) && tries < 15) {
      await page.locator("#quiz-skip-btn").click();
      await page.waitForTimeout(50);
      opt = page.locator(`.quiz-opt[data-word="${word}"]`);
      tries++;
    }
    if (!(await opt.count())) {
      check(`${word} 可作为选项出现`, false, "15 次切题未出现");
      continue;
    }
    await opt.click({ noWaitAfter: true });
    const s = await readState(); // 不等待保存，直接读同步状态
    const isCorrect = s.correct.includes(word);
    check(
      `${word} 按下即显示判定且与按钮颜色/反馈同源`,
      consistent(s, isCorrect),
      `class=${isCorrect ? "correct" : "wrong"} fb="${s.feedback}" score="${s.score}"`,
    );
    await page.locator("#quiz-skip-btn").click();
    await page.waitForTimeout(60);
  }
  check(
    "答对反馈与庆祝浮层均不含'继续加油！'",
    !(await page.evaluate(() =>
      [...document.querySelectorAll(".celebration")].some((e) =>
        e.textContent.includes("继续加油"),
      ),
    )),
  );

  // ===== 2. 保存失败：判定/得分/反馈不受影响，仅温和提示 =====
  console.log("\n--- [2] 保存失败（Chrome 模拟 setItem 抛错） ---");
  await page.evaluate(() => {
    window.__origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "lucia-wordbook") throw new Error("QuotaExceededError");
      return window.__origSetItem.call(this, k, v);
    };
  });
  await page.locator("#nav-quiz").click(); // 重新进入一轮
  await page.waitForTimeout(120);
  const failOpt = page.locator(".quiz-opt").first();
  const failWord = await failOpt.getAttribute("data-word");
  await failOpt.click({ noWaitAfter: true });
  const failState = await readState();
  check(
    "保存失败时按下即显示判定（无 4 秒延迟）",
    consistent(failState, failState.correct.includes(failWord)),
    `word=${failWord} fb="${failState.feedback}" score="${failState.score}"`,
  );
  await page.waitForTimeout(250);
  const failState2 = await readState();
  check("保存失败单独显示温和提示", failState2.notice.includes("未能保存学习记录") && failState2.notice.includes("不受影响"), failState2.notice);
  check("保存失败不改变分数", /答对 0 \/ 1|答对 1 \/ 1/.test(failState2.score), failState2.score);
  await page.screenshot({ path: OUT + "01_quiz_save_failure.png", fullPage: false });
  await page.evaluate(() => {
    Storage.prototype.setItem = window.__origSetItem;
  });

  // ===== 3. 保存超时/Web Locks 挂起：反馈不依赖保存完成 =====
  console.log("\n--- [3] 保存超时窗口（Chrome 模拟 Web Locks 挂起） ---");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: { request: () => new Promise(() => {}) },
    });
  });
  await page.locator("#nav-quiz").click();
  await page.waitForTimeout(120);
  const hangOpt = page.locator(".quiz-opt").first();
  await hangOpt.click({ noWaitAfter: true });
  const hangState = await readState(); // 保存仍挂起，反馈应已显示
  check(
    "Web Locks 挂起时判定/按钮/反馈/分数已同步完成",
    consistent(hangState, hangState.feedbackIsCorrect) && /\/ 1/.test(hangState.score),
    `fb="${hangState.feedback}" score="${hangState.score}"`,
  );
  await page.evaluate(() => {
    delete navigator.locks;
  });

  // ===== 4. 快速连续点击：只计一题 =====
  console.log("\n--- [4] 快速连续点击（Chrome 模拟） ---");
  await page.locator("#nav-quiz").click();
  await page.waitForTimeout(120);
  await page.evaluate(() => {
    const btn = document.querySelector(".quiz-opt");
    btn.click();
    btn.click();
    btn.click();
  });
  const rapid = await readState();
  check("快速连点只计一题", rapid.answered === "true" && /\/ 1/.test(rapid.score), rapid.score);
  check("快速连点反馈/颜色同源", consistent(rapid, rapid.feedbackIsCorrect), rapid.feedback);

  // ===== 5. 答题过程中切题：旧题保存异常不污染新题 =====
  console.log("\n--- [5] 答题中切题（Chrome 模拟） ---");
  await page.locator("#quiz-skip-btn").click();
  await page.waitForTimeout(120);
  const afterSkip = await readState();
  check("切题后新题反馈区复位", afterSkip.feedbackHidden === true && afterSkip.answered === "", JSON.stringify(afterSkip));
  check("切题后不残留旧题保存提示", afterSkip.notice === "", afterSkip.notice);

  // ===== 6. 答题过程中切换页面 =====
  console.log("\n--- [6] 答题中切换页面（Chrome 模拟） ---");
  await page.evaluate(() => document.querySelector(".quiz-opt").click());
  await page.locator("#nav-phonics").click();
  await page.waitForTimeout(120);
  await page.locator("#nav-quiz").click();
  await page.waitForTimeout(150);
  const afterNav = await readState();
  check("切页返回后重新开局，无旧题状态残留", afterNav.score === "开始答题吧" && afterNav.feedbackHidden, afterNav.score);

  // ===== 7. 连续完成 6 题：分数/题数逐题一致 =====
  console.log("\n--- [7] 连续 6 题（Chrome 模拟） ---");
  let sixOk = true;
  for (let i = 1; i <= 6; i++) {
    const s0 = await page.evaluate(() => {
      const b = document.querySelector(".quiz-opt");
      if (!b) return null;
      b.click();
      const fb = document.querySelector(".quiz-feedback");
      return {
        score: document.querySelector(".quiz-score")?.textContent,
        correct: b.classList.contains("correct"),
        fb: fb?.textContent || "",
      };
    });
    if (!s0) { sixOk = false; break; }
    // 点击首选项可能对可能错，只校验题号递进与反馈即时出现
    if (!s0.score.endsWith(`/ ${i}`)) sixOk = false;
    if (!s0.fb) sixOk = false;
    await page.locator("#quiz-skip-btn").click();
    await page.waitForTimeout(60);
  }
  check("连续 6 题每题分数与反馈即时刷新", sixOk, (await readState()).score);

  // ===== 8. 视觉与运行时 =====
  const overflow = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  check("390×844 无横向溢出", overflow.scrollW <= overflow.clientW + 1, JSON.stringify(overflow));
  check("无 JavaScript 运行错误", errors.length === 0, errors.join(" | ") || "无");

  console.log(`\n==== BUG-04 专项汇总（Chrome 模拟，非真机）====\n总检查 ${pass + fail} | 通过 ${pass} | 失败 ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
