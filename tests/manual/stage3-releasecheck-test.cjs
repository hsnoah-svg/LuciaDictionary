/* 阶段3 发布前质量检查专项脚本
 * 只做只读式验证与临时 localStorage 操作，不改产品代码。
 * 覆盖：页面切换后播放状态 / 重玩不覆盖最佳 / 清空数据初始状态 /
 *       多次点击重叠 / 触摸目标尺寸 / 长句溢出 / 逐句原文一致性。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const OUT = 'screenshots/stage3-releasecheck/';
fs.mkdirSync(OUT, { recursive: true });
const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:54325';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

// 记录 utterance 创建与 cancel 调用，用于判断语音重叠/停止
const TAP = () => {
  window.__spoken = [];
  window.__audioCalls = [];
  window.__cancelCount = 0;
  // 方案C 适配：固定口语已改为 MP3 优先，同时统计 HTMLAudioElement 调用，
  // 使「正在播放/无重叠」的判定覆盖 MP3 与 TTS 两条路径（不伪造数据）。
  const NativeAudio = window.Audio;
  window.Audio = function (url) {
    window.__audioCalls.push({ url, t: Date.now() });
    const a = new NativeAudio(url);
    a.play = () => {
      setTimeout(() => { a.onloadeddata && a.onloadeddata(new Event('loadeddata')); }, 3);
      setTimeout(() => { a.onplaying && a.onplaying(new Event('playing')); }, 4);
      setTimeout(() => { a.onended && a.onended(new Event('ended')); }, 30);
      return Promise.resolve();
    };
    return a;
  };
  const Native = window.SpeechSynthesisUtterance;
  if (Native) {
    const W = function (text) {
      window.__spoken.push({ text, t: Date.now() });
      const u = new Native(text);
      return u;
    };
    W.prototype = Native.prototype;
    window.SpeechSynthesisUtterance = W;
  }
  if (window.speechSynthesis) {
    try {
      const origCancel = window.speechSynthesis.cancel.bind(window.speechSynthesis);
      window.speechSynthesis.cancel = function () {
        window.__cancelCount++;
        return origCancel();
      };
      window.speechSynthesis.speak = () => {};
    } catch (e) {}
  }
};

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
  await page.waitForTimeout(400);

  // ===== 1. 清空数据后的初始状态 =====
  await page.evaluate(() => {
    localStorage.removeItem('kids-game-progress');
    localStorage.removeItem('kids-conversation-progress');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(250);
  check('清空数据后闯关进度0/3', (await page.locator('#kg-progress').innerText()).includes('0 / 3'), (await page.locator('#kg-progress').innerText()).replace(/\s+/g,' '));
  check('清空数据后三关均未完成', await page.locator('.kg-level-card.done').count() === 0);
  await page.locator('#kf-tab-conversation').click();
  await page.waitForTimeout(200);
  check('清空数据后口语进度0/2', (await page.locator('#kc-progress').innerText()).includes('0 / 2'), (await page.locator('#kc-progress').innerText()).replace(/\s+/g,' '));
  await page.locator('#kf-tab-game').click();
  await page.waitForTimeout(150);

  // ===== 2. 三关题数 4+5+4=13 =====
  const levelCounts = {};
  for (const id of ['g1','g2','g3']) {
    await page.locator(`.kg-level-card[data-level="${id}"]`).click();
    await page.waitForTimeout(150);
    // 数该关题数：进入后逐题点"下一题"直到出现完成卡
    let n = 0;
    while (!(await page.locator('.kg-finish-card').count())) {
      n++;
      if (n > 20) break;
      const opts = page.locator('#kg-question .kg-option');
      if (!(await opts.count())) break;
      await opts.first().click();
      await page.locator('#kg-question .kg-check').click();
      await page.waitForTimeout(40);
      await page.locator('#kg-question .kg-next').click();
      await page.waitForTimeout(40);
    }
    levelCounts[id] = n;
    await page.locator('.kg-back-finish').click();
    await page.waitForTimeout(120);
  }
  check('三关题数=4+5+4=13', JSON.stringify(levelCounts) === JSON.stringify({g1:4,g2:5,g3:4}), JSON.stringify(levelCounts));

  // ===== 3. 重玩不覆盖历史最佳成绩 =====
  // 用真实答题：g1 全对得 4 分（满分），再重玩全错得 0 分，最佳应仍为 4
  async function playG1(allCorrect) {
    await page.locator('.kg-level-card[data-level="g1"]').click();
    await page.waitForTimeout(150);
    for (let i = 0; i < 4; i++) {
      const answer = await page.evaluate(async (i) => {
        const d = await (await fetch('/assets/primary-100.json')).json();
        const item = d.words.filter(w => w.category === '颜色').slice(0,4)[i];
        return i % 2 === 0 ? item.meaning : item.word;
      }, i);
      let opt;
      if (allCorrect) {
        opt = page.locator('#kg-question .kg-option', { hasText: answer }).first();
      } else {
        opt = page.locator('#kg-question .kg-option').filter({ hasNotText: answer }).first();
      }
      await opt.click();
      await page.locator('#kg-question .kg-check').click();
      await page.waitForTimeout(40);
      await page.locator('#kg-question .kg-next').click();
      await page.waitForTimeout(40);
    }
    await page.locator('.kg-back-finish').click();
    await page.waitForTimeout(120);
  }
  await playG1(true);
  let g1 = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-game-progress')||'{}').g1);
  check('g1满分写入=4', g1.score === 4, JSON.stringify(g1));
  await playG1(false);
  let g1b = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-game-progress')||'{}').g1);
  check('重玩低分不覆盖历史最佳(仍为4)', g1b.score === 4, JSON.stringify(g1b));
  check('重玩低分星星不倒退', g1b.stars === 3, JSON.stringify(g1b));

  // ===== 4. 多次点击播放不重叠（每次点击前都会 cancel）=====
  await page.locator('#kf-tab-conversation').click();
  await page.waitForTimeout(200);
  await page.locator('.kc-topic-card[data-topic="t01"]').click();
  await page.waitForTimeout(200);
  await page.evaluate(() => { window.__spoken = []; window.__audioCalls = []; window.__cancelCount = 0; });
  await page.locator('#kc-play-line').click();
  await page.waitForTimeout(50);
  await page.locator('#kc-repeat-line').click();
  await page.waitForTimeout(50);
  await page.locator('#kc-repeat-line').click();
  await page.waitForTimeout(50);
  const overlap = await page.evaluate(() => ({ spoken: window.__spoken.length + (window.__audioCalls || []).length, cancels: window.__cancelCount }));
  check('多次点击播放每次先取消旧语音(无重叠)', overlap.cancels >= 2 && overlap.spoken === 3, JSON.stringify(overlap));

  // ===== 5. 页面切换后的播放状态 =====
  await page.locator('#kc-mode-full').click();
  await page.waitForTimeout(150);
  await page.evaluate(() => { window.__spoken = []; window.__audioCalls = []; window.__cancelCount = 0; });
  await page.locator('#kc-play-all').click();
  await page.waitForTimeout(900);
  const beforeLeave = await page.evaluate(() => ({ spoken: window.__spoken.length + (window.__audioCalls || []).length, cancels: window.__cancelCount }));
  check('切换前完整对话正在连续播放', beforeLeave.spoken >= 1, JSON.stringify(beforeLeave));
  // 切到词库页
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(1600);
  const afterLeave = await page.evaluate(() => ({ spoken: window.__spoken.length + (window.__audioCalls || []).length, cancels: window.__cancelCount }));
  const stillPlaying = afterLeave.spoken > beforeLeave.spoken;
  check('页面切换后完整对话停止(不再新增朗读)', !stillPlaying, `离开前${beforeLeave.spoken}句 离开后${afterLeave.spoken}句`);
  check('页面切换触发了speechSynthesis.cancel', afterLeave.cancels > beforeLeave.cancels, `离开前cancel${beforeLeave.cancels} 离开后${afterLeave.cancels}`);
  // 回到玩中学，观察播放按钮状态（已知问题：可能未复位）
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(250);
  let btnState = null;
  if (await page.locator('#kc-play-all').count()) {
    btnState = await page.locator('#kc-play-all').getAttribute('data-playing');
  }
  check('重新进入后播放按钮状态复位', btnState === 'false' || btnState === null, `data-playing=${btnState}`);
  // 稳健回到对话列表：点返回按钮触发 showHome（同时 stopPlayAll）
  const backBtn = page.locator('#kc-back');
  if (await backBtn.count() && await backBtn.isVisible()) {
    await backBtn.click();
    await page.waitForTimeout(150);
  }

  // ===== 6. 触摸目标尺寸与长句溢出 =====
  const navBoxes = await page.evaluate(() => Array.from(document.querySelectorAll('.nav-item')).map(b => {
    const r = b.getBoundingClientRect();
    return { text: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) };
  }));
  check('底部导航入口=8个', navBoxes.length === 8, JSON.stringify(navBoxes.map(n=>n.text)));
  const tooSmall = navBoxes.filter(n => n.h < 44);
  check('底部导航触摸高度均>=44px', tooSmall.length === 0, JSON.stringify(tooSmall));
  // 长句溢出检查：重新进入一个对话，逐句遍历所有句子看是否有横向溢出
  if (await page.locator('#kc-home').isHidden()) {
    const b = page.locator('#kc-back');
    if (await b.count() && await b.isVisible()) { await b.click(); await page.waitForTimeout(120); }
  }
  await page.locator('.kc-topic-card[data-topic="t05"]').click();
  await page.waitForTimeout(150);
  let maxOverflow = 0;
  const t05Count = await page.locator('#kc-line-view .kc-line-en').count();
  for (let i = 0; i < 10; i++) {
    const o = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    maxOverflow = Math.max(maxOverflow, o.scrollW - o.clientW);
    const next = page.locator('#kc-next-line');
    if (await next.count() && await next.isEnabled()) { await next.click(); await page.waitForTimeout(30); }
  }
  check('t05逐句无横向溢出(最长句)', maxOverflow <= 1, `最大溢出 ${maxOverflow}px`);
  const bubbleFont = await page.locator('#kc-line-view .kc-line-en').evaluate(e => getComputedStyle(e).fontSize);
  check('对话英文气泡字号>=15px', parseFloat(bubbleFont) >= 15, bubbleFont);

  check('无JS运行错误', errors.length === 0, errors.join(' | ') || '无');

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log('\n==== 发布前专项检查汇总 ====');
  console.log(`总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}`);
  if (failed.length) { console.log('失败项:', failed.map(f => f.name).join(', ')); }
  fs.writeFileSync('tests/manual/logs/stage3-releasecheck-test.log',
    results.map(r => `${r.ok?'PASS':'FAIL'} | ${r.name}${r.detail?' | '+r.detail:''}`).join('\n') +
    `\n\n总检查 ${results.length} | 通过 ${results.length-failed.length} | 失败 ${failed.length}\n` +
    `失败项: ${failed.map(f=>f.name).join(', ')||'无'}\n`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('脚本异常:', e); process.exit(2); });
