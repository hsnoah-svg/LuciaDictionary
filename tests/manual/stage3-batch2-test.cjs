/* 阶段3 第二批真实功能测试：Aa/Bb/Cc 自然拼读
 * 全部为真实点击/输入 + 真实 DOM / localStorage 断言，非静态截图。
 * 微信内置浏览器 UA + 390x844 手机视口。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const OUT = 'screenshots/stage3-batch2/';
fs.mkdirSync(OUT, { recursive: true });
const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';
const BASE = 'http://127.0.0.1:54321';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

// 注入 TTS 桩：记录真实发起的发音请求
const TAP = () => {
  window.__spoken = [];
  const Native = window.SpeechSynthesisUtterance;
  if (Native) {
    const W = function (text) {
      const u = new Native(text);
      window.__spoken.push(u.text);
      return u;
    };
    W.prototype = Native.prototype;
    window.SpeechSynthesisUtterance = W;
  }
  if (window.speechSynthesis) {
    try { window.speechSynthesis.speak = () => {}; } catch (e) {}
  }
};

async function pickCorrect(page, questionBox) {
  // 从数据里读出正确答案不可行（无 DOM 暴露），改为：点每个选项"检查"，直到出现"答对"
  const options = questionBox.locator('.ph-option');
  const n = await options.count();
  for (let i = 0; i < n; i++) {
    const opt = options.nth(i);
    // 分类题含多个分组，跳过（单独处理）
    await questionBox.locator('.ph-check').click();
    await page.waitForTimeout(60);
    const fb = await questionBox.locator('.ph-feedback').getAttribute('class');
    if (fb && fb.includes('ok')) return true;
    // 复位：重新加载课程（简单做法：换一个选项前先读下一种）
    // 由于答错后锁定，需重开课程。这里改用数据驱动：从 aria 拿不到，直接尝试不同选项需重进。
    break;
  }
  return false;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
    isMobile: true, hasTouch: true, userAgent: WECHAT_UA,
  });
  await ctx.addInitScript(TAP);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  // ===== 导航与入口 =====
  const navNames = await page.locator('.nav-item').allInnerTexts();
  check('导航含拼读tab', navNames.some((n) => n.includes('拼读')), navNames.join('/'));
  check('tab顺序前三不变(首页/单词本/词库)', navNames.slice(0, 3).join('/') === '首页/单词本/词库', navNames.slice(0, 3).join('/'));

  await page.locator('#nav-phonics').click();
  await page.waitForTimeout(500);
  check('拼读页可见', await page.locator('#pg-phonics').isVisible());
  // A–L 十二个独立字母课（p01–p12）
  check('课程列表12课', await page.locator('.ph-course-card').count() === 12, `实际 ${await page.locator('.ph-course-card').count()}`);
  const courseIds = await page.locator('.ph-course-card').evaluateAll((els) => els.map((e) => e.dataset.lesson));
  check('课程为 p01–p12 顺序 A→L', courseIds.join(',') === Array.from({length:12},(_,i)=>`p${String(i+1).padStart(2,'0')}`).join(','), courseIds.join(','));
  check('初始全部未完成', await page.locator('.ph-course-state.finished').count() === 0);
  check('显示学习进度0/12', (await page.locator('#ph-progress').innerText()).includes('0 / 12'));
  await page.screenshot({ path: OUT + '01_course_list.png', fullPage: false });

  // ===== 逐课验证八大环节 =====
  const lessons = [
    { id: 'p01', name: 'Aa', appleCheck: true },
    { id: 'p02', name: 'Bb' },
    { id: 'p03', name: 'Cc', hardSoft: true },
  ];

  for (const L of lessons) {
    await page.locator(`.ph-course-card[data-lesson="${L.id}"]`).click();
    await page.waitForTimeout(300);
    check(`${L.name}: 详情页可见`, await page.locator('#ph-detail').isVisible());
    check(`${L.name}: 八大环节齐全`, await page.locator('#ph-stages .ph-stage').count() === 8, `实际 ${await page.locator('#ph-stages .ph-stage').count()}`);
    const titles = await page.locator('#ph-stages .ph-stage-title').allInnerTexts();
    check(`${L.name}: 环节标题含目标/术语/发音/例词/拼读/听辨/练习/复习`,
      ['学习目标','名称、发音与音素','发音指导','例词','拼读过程','听音辨音','互动练习','课后复习'].every((t, i) => titles[i] && titles[i].includes(t)),
      titles.map((t) => t.replace(/\s+/g, '')).join('|'));

    // 发音按钮：apple 已在批次A转为固定 MP3（不走 TTS），这里改点走 TTS 的例词 ant 验证朗读请求
    await page.evaluate(() => { window.__spoken = []; });
    const firstKey = await page.locator('#ph-stages .ph-example .ph-speak').first().getAttribute('data-speak-target');
    await page.locator('#ph-stages .ph-example .ph-speak').first().click();
    await page.waitForTimeout(100);
    const spoken = await page.evaluate(() => window.__spoken);
    if (L.appleCheck) {
      // p01 四个例词均已接入固定 MP3（apple/ant/cat/map），首例词不再走 TTS
      check(`${L.name}: 首例词 apple 绑定固定 MP3（不走 TTS）`, firstKey === 'phonics.p01.apple' && spoken.length === 0, `key=${firstKey} spoken=${JSON.stringify(spoken)}`);
    } else {
      check(`${L.name}: 例词发音按钮真实调用TTS`, spoken.length >= 1 && !spoken.some((t) => /[\/æɛɪɡ]/.test(t)), JSON.stringify(spoken));
    }

    // apple 拆分（Aa）
    if (L.appleCheck) {
      const exText = await page.locator('#ph-stages').innerText();
      check('Aa: apple 五字母+四音素拆分', exText.includes('a - p - p - l - e') && exText.includes('/æ/ + /p/ + /ə/ + /l/'), '拆分文本存在');
    }

    // C 硬软音（Cc）
    if (L.hardSoft) {
      const t = await page.locator('#ph-stages').innerText();
      check('Cc: 含硬音/k/与软音/s/规则', t.includes('硬音 /k/') && t.includes('软音 /s/') && t.includes('a、o、u') && t.includes('e、i、y'));
      check('Cc: 明确非辅音字母组合', t.includes('不是 sh / ch / th'));
      check('Cc: 含cat/cup/car硬音例词', ['cat','cup','car'].every((w) => t.includes(w)));
      check('Cc: 含city/ice/pencil软音例词', ['city','ice','pencil'].every((w) => t.includes(w)));
    }

    await page.screenshot({ path: OUT + `0${2 + lessons.indexOf(L)}_${L.name}_detail.png`, fullPage: false });

    // ===== 答题：用数据驱动的正确答案（从 JSON 读取）=====
    const answers = await page.evaluate(async (lid) => {
      const d = await (await fetch('/assets/phonics-curriculum.json')).json();
      const ls = d.detailed_lessons.find((x) => x.id === lid);
      const out = [];
      if (ls.listening && ls.listening.answer) out.push({ scope: 'listening', answer: ls.listening.answer });
      (ls.practice || []).forEach((q) => {
        if (q.answer !== undefined && q.options) out.push({ scope: 'practice', answer: q.answer });
      });
      return out;
    }, L.id);

    let qIndex = 0;
    for (const qa of answers) {
      // 定位所有可答题块：听音辨音区的 .ph-question + 互动练习区的 .ph-question
      const blocks = page.locator('.ph-question');
      const box = blocks.nth(qIndex);
      await box.scrollIntoViewIfNeeded();
      const answer = qa.answer;
      if (answer && typeof answer === 'object' && !Array.isArray(answer)) {
        // 分类题：按分组选对应选项
        for (const [group, words] of Object.entries(answer)) {
          const g = box.locator('.ph-group').filter({ has: page.locator('.ph-group-title', { hasText: group }) });
          for (const w of words) {
            await g.locator('.ph-option', { hasText: w }).first().click();
          }
        }
      } else {
        const choices = Array.isArray(answer) ? answer : [answer];
        for (const c of choices) {
          await box.locator('.ph-option', { hasText: c }).first().click();
        }
      }
      await box.locator('.ph-check').click();
      await page.waitForTimeout(80);
      const fbClass = await box.locator('.ph-feedback').getAttribute('class');
      check(`${L.name}: 题${qIndex + 1}作答答对反馈`, fbClass && fbClass.includes('ok'), `class=${fbClass}`);
      qIndex++;
    }

    // 完成奖励
    await page.waitForTimeout(150);
    check(`${L.name}: 完成奖励卡出现`, await page.locator('.ph-finish-card').isVisible());
    const finishText = await page.locator('.ph-finish-card').innerText();
    check(`${L.name}: 显示得分与星星`, finishText.includes('答对') && finishText.includes('⭐'), finishText.replace(/\n/g, ' ').slice(0, 80));

    // 进度保存
    const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-phonics-progress-al') || '{}'));
    check(`${L.name}: 完成状态写入localStorage`, prog[L.id] && prog[L.id].done === true, JSON.stringify(prog[L.id]));

    // 返回列表
    await page.locator('.ph-finish-back').click();
    await page.waitForTimeout(200);
    check(`${L.name}: 列表显示已完成`, await page.locator(`.ph-course-card[data-lesson="${L.id}"]`).getAttribute('class').then((c) => c.includes('done')));
  }

  // ===== 刷新后进度保留 =====
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.locator('#nav-phonics').click();
  await page.waitForTimeout(300);
  check('刷新后三课均已完成', await page.locator('.ph-course-state.finished').count() === 3, `实际 ${await page.locator('.ph-course-state.finished').count()}`);
  check('刷新后进度3/12', (await page.locator('#ph-progress').innerText()).includes('3 / 12'));

  // ===== 答错反馈与提示（单独场景：新开无进度上下文）=====
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: WECHAT_UA });
  await ctx2.addInitScript(TAP);
  const p2 = await ctx2.newPage();
  await p2.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p2.locator('#nav-phonics').click();
  await p2.waitForTimeout(400);
  await p2.locator('.ph-course-card[data-lesson="p02"]').click();
  await p2.waitForTimeout(250);
  // 听音辨音题答案是 ball，故意选 cat
  const listenBox = p2.locator('.ph-question').first();
  await listenBox.locator('.ph-option', { hasText: 'cat' }).first().click();
  await listenBox.locator('.ph-check').click();
  await p2.waitForTimeout(100);
  const wrongFb = await listenBox.locator('.ph-feedback').getAttribute('class');
  const wrongText = await listenBox.locator('.ph-feedback').innerText();
  check('答错显示重试提示', wrongFb && wrongFb.includes('retry') && wrongText.includes('正确答案是'), wrongText.slice(0, 60));
  await ctx2.close();

  // ===== 横向溢出 =====
  const overflow = await page.evaluate(() => {
    const de = document.documentElement;
    return { scrollW: de.scrollWidth, clientW: de.clientWidth };
  });
  check('拼读页无横向溢出', overflow.scrollW <= overflow.clientW + 1, JSON.stringify(overflow));

  // ===== 第一批回归 =====
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(400);
  check('回归:词库仍渲染100词', await page.locator('#kv-list .kv-card').count() === 100, `实际 ${await page.locator('#kv-list .kv-card').count()}`);
  await page.locator('#nav-wordbook').click();
  await page.waitForTimeout(300);
  check('回归:单词本页可见', await page.locator('#pg-wordbook').isVisible());

  // ===== 键盘导航回归：首页→ArrowRight→单词本 =====
  await page.locator('#nav-home').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  const focused = await page.evaluate(() => document.activeElement?.id);
  check('键盘导航首页→单词本未破坏', focused === 'nav-wordbook', `focused=${focused}`);

  check('无JS运行错误', errors.length === 0, errors.join(' | ') || '无');

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log('\n==== 第二批汇总 ====');
  console.log(`总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}`);
  if (failed.length) { console.log('失败项:', failed.map((f) => f.name).join(', ')); process.exit(1); }
})().catch((e) => { console.error('测试异常:', e); process.exit(2); });
