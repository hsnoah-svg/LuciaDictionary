/* 阶段3 第三批真实功能测试：趣味闯关 + 生活情景口语
 * 全部为真实点击/输入 + 真实 DOM / localStorage 断言，非静态截图。
 * 微信内置浏览器 UA + 390x844 手机视口。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const OUT = 'screenshots/stage3-batch3/';
fs.mkdirSync(OUT, { recursive: true });
const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:54323';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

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

async function spoken(page) {
  return page.evaluate(() => window.__spoken.slice());
}

async function answerFor(page, levelId, questionIndex) {
  return page.evaluate(async ({ levelId, questionIndex }) => {
    if (levelId === 'g1' || levelId === 'g3') {
      const cat = levelId === 'g1' ? '颜色' : '动物';
      const data = await (await fetch('/assets/primary-100.json')).json();
      const list = data.words.filter((w) => w.category === cat).slice(0, 4);
      const item = list[questionIndex];
      return questionIndex % 2 === 0 ? item.meaning : item.word;
    }
    const data = await (await fetch('/assets/phonics-curriculum.json')).json();
    const byId = Object.fromEntries(data.detailed_lessons.map((l) => [l.id, l]));
    const answers = [
      byId.p01.listening.answer,
      byId.p01.practice[0].answer,
      byId.p02.practice[0].answer,
      byId.p03.listening.answer,
      byId.p01.examples.find((e) => e.word === 'cat').word,
    ];
    return answers[questionIndex];
  }, { levelId, questionIndex });
}

async function playLevel(page, levelId, { wrongFirst = false } = {}) {
  await page.locator(`.kg-level-card[data-level="${levelId}"]`).click();
  await page.waitForTimeout(220);
  const count = await page.locator('#kg-question .kg-option').count();
  const total = await page.evaluate((id) => ({
    g1: 4, g2: 5, g3: 4,
  }[id]), levelId);
  check(`${levelId}: 关卡题目渲染`, count > 0 && count === 3, `选项数 ${count}`);

  let score = 0;
  for (let i = 0; i < total; i++) {
    const answer = await answerFor(page, levelId, i);
    const before = (await spoken(page)).length;
    const listenBtn = page.locator('#kg-question .kg-listen');
    if (await listenBtn.count()) {
      await listenBtn.click();
      await page.waitForTimeout(60);
      const after = await spoken(page);
      check(`${levelId}: 第${i + 1}题听音真实调用TTS`, after.length > before, `新增 ${after.length - before} 次`);
    }
    const wrong = wrongFirst && i === 0;
    if (wrong) {
      const wrongOption = page.locator('#kg-question .kg-option').filter({ hasNotText: answer }).first();
      await wrongOption.click();
    } else {
      await page.locator('#kg-question .kg-option', { hasText: answer }).first().click();
    }
    await page.locator('#kg-question .kg-check').click();
    await page.waitForTimeout(70);
    const feedback = await page.locator('#kg-feedback').getAttribute('class');
    const text = (await page.locator('#kg-feedback').innerText()).replace(/\s+/g, ' ');
    if (wrong) {
      check(`${levelId}: 答错显示正确答案与提示`, feedback.includes('retry') && text.includes('正确答案是') && text.includes('小提示'), text.slice(0, 100));
    } else {
      check(`${levelId}: 第${i + 1}题答对积极反馈`, feedback.includes('ok') && text.includes('答对'), text.slice(0, 80));
      score++;
    }
    await page.locator('#kg-question .kg-next').click();
    await page.waitForTimeout(70);
  }
  check(`${levelId}: 完成奖励卡出现`, await page.locator('.kg-finish-card').isVisible());
  const finishText = (await page.locator('.kg-finish-card').innerText()).replace(/\s+/g, ' ');
  check(`${levelId}: 显示得分与星星`, finishText.includes('得分') && finishText.includes('⭐'), finishText.slice(0, 90));
  const progress = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-game-progress') || '{}'));
  check(`${levelId}: 成绩写入localStorage`, progress[levelId] && progress[levelId].done === true && progress[levelId].score === score, JSON.stringify(progress[levelId]));
  await page.screenshot({ path: OUT + `0${3 + ['g1', 'g2', 'g3'].indexOf(levelId)}_${levelId}_finish.png`, fullPage: false });
  await page.locator('.kg-back-finish').click();
  await page.waitForTimeout(150);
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
  check('导航含玩中学tab', navNames.some((n) => n.includes('玩中学')), navNames.join('/'));
  check('tab顺序前三不变(首页/单词本/词库)', navNames.slice(0, 3).join('/') === '首页/单词本/词库', navNames.slice(0, 3).join('/'));
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(400);
  check('玩中学页可见', await page.locator('#pg-kids-fun').isVisible());
  check('两个功能入口可见', await page.locator('#kf-tab-game').isVisible() && await page.locator('#kf-tab-conversation').isVisible());
  check('三关列表渲染', await page.locator('.kg-level-card').count() === 3, `实际 ${await page.locator('.kg-level-card').count()}`);
  check('初始进度0/3', (await page.locator('#kg-progress').innerText()).includes('0 / 3'));
  await page.screenshot({ path: OUT + '01_game_levels.png', fullPage: false });

  await playLevel(page, 'g1', { wrongFirst: true });
  await playLevel(page, 'g2');
  await playLevel(page, 'g3');

  // ===== 刷新后游戏进度保留 =====
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(300);
  check('刷新后闯关进度3/3', (await page.locator('#kg-progress').innerText()).includes('3 / 3'), (await page.locator('#kg-progress').innerText()).replace(/\s+/g, ' '));
  check('刷新后三关均显示已完成', await page.locator('.kg-level-card.done').count() === 3, `实际 ${await page.locator('.kg-level-card.done').count()}`);

  // ===== 生活情景口语 =====
  await page.locator('#kf-tab-conversation').click();
  await page.waitForTimeout(300);
  check('口语视图可见', await page.locator('#kf-conversation-view').isVisible());
  check('两个情景列表渲染', await page.locator('.kc-topic-card').count() === 2, `实际 ${await page.locator('.kc-topic-card').count()}`);
  await page.screenshot({ path: OUT + '05_conversation_topics.png', fullPage: false });

  await page.locator('.kc-topic-card[data-topic="t01"]').click();
  await page.waitForTimeout(250);
  const firstLine = await page.locator('#kc-line-view .kc-line-en').innerText();
  check('t01 首句逐字使用v0.4', firstLine === "Hi! I'm Lily. What's your name?", firstLine);
  check('t01 按角色展示', (await page.locator('#kc-line-view .kc-role').innerText()).includes('小朋友A'));
  await page.evaluate(() => { window.__spoken = []; });
  await page.locator('#kc-play-line').click();
  await page.waitForTimeout(80);
  check('t01 逐句播放真实调用TTS', (await spoken(page)).includes(firstLine), JSON.stringify(await spoken(page)));
  await page.locator('#kc-repeat-line').click();
  await page.waitForTimeout(80);
  check('t01 重复播放再次调用TTS', (await spoken(page)).filter((s) => s === firstLine).length >= 2, JSON.stringify(await spoken(page)));
  await page.screenshot({ path: OUT + '06_t01_line_mode.png', fullPage: false });

  await page.locator('#kc-next-line').click();
  await page.waitForTimeout(100);
  check('t01 下一句切换成功', (await page.locator('#kc-line-view .kc-line-en').innerText()) === "My name's Tom. Nice to meet you!");
  await page.locator('#kc-prev-line').click();
  await page.waitForTimeout(100);
  check('t01 上一句切换成功', (await page.locator('#kc-line-view .kc-line-en').innerText()) === firstLine);
  await page.locator('#kc-fav-line').click();
  await page.waitForTimeout(100);
  await page.locator('#kc-learn-line').click();
  await page.waitForTimeout(100);
  let conv = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-conversation-progress') || '{}'));
  check('t01 收藏/已学写入localStorage', conv.t01 && conv.t01.favorites.includes('l0') && conv.t01.learned.includes('l0'), JSON.stringify(conv.t01));

  await page.locator('#kc-mode-full').click();
  await page.waitForTimeout(150);
  check('t01 完整对话10句', await page.locator('#kc-full-view .kc-full-row').count() === 10, `实际 ${await page.locator('#kc-full-view .kc-full-row').count()}`);
  const secondLine = "My name's Tom. Nice to meet you!";
  await page.locator('#kc-full-view .kc-full-row').nth(1).locator('.kc-full-play').click();
  await page.waitForTimeout(80);
  check('t01 完整对话逐句播放TTS', (await spoken(page)).includes(secondLine), JSON.stringify(await spoken(page).then((a) => a.slice(-2))));
  await page.evaluate(() => { window.__spoken = []; });
  await page.locator('#kc-play-all').click();
  await page.waitForTimeout(2600);
  check('t01 完整对话连续播放多句', (await spoken(page)).length >= 2, `播放 ${(await spoken(page)).length} 句`);
  await page.locator('.kc-line-btn', { hasText: '停止播放' }).first().click();
  await page.waitForTimeout(100);
  check('t01 可停止完整对话播放', (await page.locator('#kc-play-all').innerText()).includes('播放完整对话'));
  check('t01 重点句4条', await page.locator('#kc-key .kc-key-row').count() === 4, `实际 ${await page.locator('#kc-key .kc-key-row').count()}`);
  await page.locator('#kc-key .kc-key-row').first().locator('.kc-key-btn').nth(1).click();
  await page.waitForTimeout(80);
  conv = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-conversation-progress') || '{}'));
  check('t01 重点句可收藏', conv.t01.favorites.includes('k0'), JSON.stringify(conv.t01.favorites));
  await page.screenshot({ path: OUT + '07_t01_full_mode.png', fullPage: false });

  await page.locator('#kc-finish-btn').click();
  await page.waitForTimeout(150);
  check('t01 完成状态显示', await page.locator('.kc-finish-card').isVisible());
  conv = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-conversation-progress') || '{}'));
  check('t01 完成状态写入localStorage', conv.t01.done === true, JSON.stringify(conv.t01));
  await page.locator('.kc-back-finish').click();
  await page.waitForTimeout(150);

  await page.locator('.kc-topic-card[data-topic="t05"]').click();
  await page.waitForTimeout(250);
  const t05First = await page.locator('#kc-line-view .kc-line-en').innerText();
  check('t05 首句逐字使用v0.4', t05First === 'Hello! What would you like to eat?', t05First);
  check('t05 角色为服务员', (await page.locator('#kc-line-view .kc-role').innerText()).includes('服务员'));
  await page.evaluate(() => { window.__spoken = []; });
  await page.locator('#kc-play-line').click();
  await page.waitForTimeout(80);
  check('t05 逐句播放真实调用TTS', (await spoken(page)).includes(t05First));
  await page.locator('#kc-next-line').click();
  await page.waitForTimeout(100);
  check('t05 下一句切换成功', (await page.locator('#kc-line-view .kc-line-en').innerText()) === "I'd like some rice and chicken, please.");
  await page.locator('#kc-mode-full').click();
  await page.waitForTimeout(120);
  check('t05 完整对话10句', await page.locator('#kc-full-view .kc-full-row').count() === 10, `实际 ${await page.locator('#kc-full-view .kc-full-row').count()}`);
  const t05Last = await page.locator('#kc-full-view .kc-full-row').last().locator('.kc-line-en').innerText();
  check('t05 末句逐字使用v0.4', t05Last === "You're welcome!", t05Last);
  await page.screenshot({ path: OUT + '08_t05_full_mode.png', fullPage: false });
  await page.locator('#kc-finish-btn').click();
  await page.waitForTimeout(150);
  conv = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-conversation-progress') || '{}'));
  check('t05 完成状态写入localStorage', conv.t05.done === true, JSON.stringify(conv.t05));
  await page.locator('.kc-back-finish').click();
  await page.waitForTimeout(150);

  // ===== 刷新后口语进度保留 =====
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(200);
  await page.locator('#kf-tab-conversation').click();
  await page.waitForTimeout(200);
  check('刷新后口语进度2/2', (await page.locator('#kc-progress').innerText()).includes('2 / 2'), (await page.locator('#kc-progress').innerText()).replace(/\s+/g, ' '));
  check('刷新后两个情景均已完成', await page.locator('.kc-topic-card.done').count() === 2, `实际 ${await page.locator('.kc-topic-card.done').count()}`);

  // ===== 前两批回归 =====
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(400);
  check('回归:词库仍渲染100词', await page.locator('#kv-list .kv-card').count() === 100, `实际 ${await page.locator('#kv-list .kv-card').count()}`);
  await page.locator('#nav-phonics').click();
  await page.waitForTimeout(350);
  check('回归:拼读十二课仍在', await page.locator('.ph-course-card').count() === 12);
  await page.locator('.ph-course-card[data-lesson="p01"]').click();
  await page.waitForTimeout(200);
  check('回归:Aa八大环节仍在', await page.locator('#ph-stages .ph-stage').count() === 8);
  await page.locator('#nav-wordbook').click();
  await page.waitForTimeout(250);
  check('回归:单词本页可见', await page.locator('#pg-wordbook').isVisible());
  await page.locator('#nav-home').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  check('键盘导航首页→单词本未破坏', (await page.evaluate(() => document.activeElement?.id)) === 'nav-wordbook');

  const overflow = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  check('页面无横向溢出', overflow.scrollW <= overflow.clientW + 1, JSON.stringify(overflow));

  // ===== TTS 不可用时的友好提示（不假装播放成功）=====
  const ctx3 = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    userAgent: WECHAT_UA,
  });
  await ctx3.addInitScript(() => {
    window.alert = () => {};
    try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) {}
    try { Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: undefined, configurable: true }); } catch (e) {}
  });
  const p3 = await ctx3.newPage();
  await p3.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p3.locator('#nav-kids-fun').click();
  await p3.waitForTimeout(250);
  await p3.locator('#kf-tab-conversation').click();
  await p3.waitForTimeout(150);
  await p3.locator('.kc-topic-card[data-topic="t01"]').click();
  await p3.waitForTimeout(200);
  await p3.locator('#kc-play-line').click();
  await p3.waitForTimeout(120);
  const noTts = await p3.locator('#kc-speak-status-line').innerText();
  check('TTS不可用时显示友好提示', noTts.includes('这台设备暂时不能朗读英文'), noTts);
  check('TTS不可用时未假装播放成功', !noTts.includes('正在播放'), noTts);
  await ctx3.close();

  check('无JS运行错误', errors.length === 0, errors.join(' | ') || '无');

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log('\n==== 第三批汇总 ====');
  console.log(`总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}`);
  if (failed.length) { console.log('失败项:', failed.map((f) => f.name).join(', ')); process.exit(1); }
})().catch((e) => { console.error('测试异常:', e); process.exit(2); });
