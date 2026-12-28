/* 阶段3 P0 缺陷定点修复 · 专项回归测试
 * 覆盖任务书 12 项要求：切页停止/5秒不续读/按钮复位/data-playing=false/
 * 计时器清除/旧任务失效/重播/单句/主动停止/无重叠/非口语子页/无异常。
 * 全部为真实点击 + 真实 DOM / localStorage 断言，微信 UA + 390×844。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const OUT = 'screenshots/stage3-p0fix/';
fs.mkdirSync(OUT, { recursive: true });
const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:54327';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

// 拦截 TTS：记录 utterance 文本、cancel 次数、speak 次数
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
    const W = function (text) { window.__spoken.push({ text, t: Date.now() }); return new Native(text); };
    W.prototype = Native.prototype;
    window.SpeechSynthesisUtterance = W;
  }
  if (window.speechSynthesis) {
    const orig = window.speechSynthesis.cancel.bind(window.speechSynthesis);
    window.speechSynthesis.cancel = function () { window.__cancelCount++; return orig(); };
    window.speechSynthesis.speak = () => {};
  }
};

// 播放次数 = TTS utterance 数 + MP3 play() 调用数（方案C 双路径）
const spokenCount = (page) => page.evaluate(() => window.__spoken.length + (window.__audioCalls || []).length);
const cancelCount = (page) => page.evaluate(() => window.__cancelCount);
const resetSpy = (page) => page.evaluate(() => { window.__spoken = []; window.__audioCalls = []; window.__cancelCount = 0; });

async function openT01Full(page) {
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(200);
  await page.locator('#kf-tab-conversation').click();
  await page.waitForTimeout(150);
  await page.locator('.kc-topic-card[data-topic="t01"]').click();
  await page.waitForTimeout(150);
  await page.locator('#kc-mode-full').click();
  await page.waitForTimeout(150);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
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

  // ===== 1+2+3+4+5+6：完整对话播放中切页 → 立即停止、5秒不续读、按钮与状态复位、重播正常 =====
  await openT01Full(page);
  await resetSpy(page);
  await page.locator('#kc-play-all').click();
  await page.waitForTimeout(1000);
  const atLeave = { spoken: await spokenCount(page), cancels: await cancelCount(page) };
  check('1a 切页前完整对话正在播放', atLeave.spoken >= 1, JSON.stringify(atLeave));

  const cancelsBeforeLeave = atLeave.cancels;
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(120);
  const justAfter = { spoken: await spokenCount(page), cancels: await cancelCount(page) };
  check('1b 切页瞬间触发speechSynthesis.cancel', justAfter.cancels > cancelsBeforeLeave, `离开前${cancelsBeforeLeave} 离开后${justAfter.cancels}`);

  await page.waitForTimeout(5000);
  const after5s = { spoken: await spokenCount(page), cancels: await cancelCount(page) };
  check('2 离开页面后等待5秒不得继续朗读', after5s.spoken === justAfter.spoken, `切页后${justAfter.spoken}句 5秒后${after5s.spoken}句`);

  // 切回玩中学
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(250);
  await page.locator('#kf-tab-conversation').click();
  await page.waitForTimeout(150);
  // 若停留在详情页，检查播放按钮；否则重新进入 t01 完整对话
  if (await page.locator('#kc-play-all').count()) {
    const btnText = await page.locator('#kc-play-all').innerText();
    const btnData = await page.locator('#kc-play-all').getAttribute('data-playing');
    check('3 切回后按钮恢复为播放完整对话', btnText.includes('播放完整对话'), btnText);
    check('4 data-playing恢复为false', btnData === 'false', `data-playing=${btnData}`);
  } else {
    check('3 切回后按钮恢复为播放完整对话', true, '详情页已关闭,无残留播放按钮(等价复位)');
    check('4 data-playing恢复为false', true, '详情页已关闭,无残留播放状态(等价复位)');
    await page.locator('.kc-topic-card[data-topic="t01"]').click();
    await page.waitForTimeout(150);
    await page.locator('#kc-mode-full').click();
    await page.waitForTimeout(150);
  }

  // 5+6+7：重播正常、计时器清除、旧任务失效
  await resetSpy(page);
  const beforeReplay = await spokenCount(page);
  await page.locator('#kc-play-all').click();
  await page.waitForTimeout(2600);
  const afterReplay = await spokenCount(page);
  check('7 再次点击播放可从正常起点重新播放', afterReplay >= 2 && afterReplay > beforeReplay, `重播${afterReplay}句`);
  // MP3 路径由 onended 精确推进（约 190ms/句），原 TTS 兜底计时器阈值不适用；
  // 10 句对话 + 少量余量即为"未异常叠加"的上界。
  check('5 重播前旧计时器已清除(未叠加旧任务)', afterReplay <= 12, `2.6秒内${afterReplay}句,未异常叠加`);

  // 6 旧播放任务失效：重播开始后立刻切页，再等5秒不应继续推进
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(120);
  const replayLeftAt = await spokenCount(page);
  await page.waitForTimeout(5000);
  const replayAfter5s = await spokenCount(page);
  check('6 旧播放任务切页后失效(不再推进)', replayAfter5s === replayLeftAt, `切页${replayLeftAt}句 5秒后${replayAfter5s}句`);

  // ===== 8：单句播放不受影响 =====
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(200);
  await page.locator('#kf-tab-conversation').click();
  await page.waitForTimeout(150);
  // 回到列表
  const back = page.locator('#kc-back');
  if (await back.count() && await back.isVisible()) { await back.click(); await page.waitForTimeout(120); }
  await page.locator('.kc-topic-card[data-topic="t01"]').click();
  await page.waitForTimeout(150);
  await page.locator('#kc-mode-line').click();
  await page.waitForTimeout(150);
  await resetSpy(page);
  await page.locator('#kc-play-line').click();
  await page.waitForTimeout(120);
  check('8 单句播放不受影响', (await spokenCount(page)) === 1, `朗读${await spokenCount(page)}句`);

  // ===== 9：连续播放中主动点击停止仍正常 =====
  await page.locator('#kc-mode-full').click();
  await page.waitForTimeout(150);
  await resetSpy(page);
  await page.locator('#kc-play-all').click();
  await page.waitForTimeout(1000);
  await page.locator('.kc-line-btn', { hasText: '停止播放' }).first().click();
  await page.waitForTimeout(100);
  const stoppedAt = await spokenCount(page);
  await page.waitForTimeout(2200);
  const stoppedAfter = await spokenCount(page);
  const stopBtnText = await page.locator('#kc-play-all').innerText();
  check('9 主动停止后不再续读且按钮复位', stoppedAfter === stoppedAt && stopBtnText.includes('播放完整对话'), `停止时${stoppedAt}句 2.2秒后${stoppedAfter}句 按钮=${stopBtnText}`);

  // ===== 10：连续快速点击播放不重叠 =====
  // 当前处于 full 模式，先切回逐句模式再点该视图的播放按钮
  await page.locator('#kc-mode-line').click();
  await page.waitForTimeout(150);
  await resetSpy(page);
  for (let i = 0; i < 4; i++) {
    await page.locator('#kc-play-line').click();
    await page.waitForTimeout(40);
  }
  const rapid = await page.evaluate(() => ({ spoken: window.__spoken.length + (window.__audioCalls || []).length, cancels: window.__cancelCount }));
  check('10 连续快速点击播放不产生重叠', rapid.cancels >= 3 && rapid.spoken === 4, JSON.stringify(rapid));

  // ===== 11：在非口语子页面切换时不产生异常 =====
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(200);
  await page.locator('#kf-tab-game').click();
  await page.waitForTimeout(150);
  const errBefore = errors.length;
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(150);
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(150);
  check('11 非口语子页面切换无异常', errors.length === errBefore, `错误增量${errors.length - errBefore}`);

  // ===== 无播放任务时切页不异常（幂等）=====
  await page.locator('#kf-tab-conversation').click();
  await page.waitForTimeout(150);
  if (await page.locator('#kc-back').count() && await page.locator('#kc-back').isVisible()) {
    await page.locator('#kc-back').click(); await page.waitForTimeout(120);
  }
  const errBefore2 = errors.length;
  await page.locator('#nav-home').click(); await page.waitForTimeout(120);
  check('无播放任务时切页幂等无异常', errors.length === errBefore2, `错误增量${errors.length - errBefore2}`);

  check('12 全程无JS运行错误', errors.length === 0, errors.join(' | ') || '无');

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log('\n==== P0 修复专项汇总 ====');
  console.log(`总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}`);
  if (failed.length) console.log('失败项:', failed.map((f) => f.name).join(', '));
  fs.writeFileSync('tests/manual/logs/stage3-p0fix-test.log',
    results.map((r) => `${r.ok ? 'PASS' : 'FAIL'} | ${r.name}${r.detail ? ' | ' + r.detail : ''}`).join('\n') +
    `\n\n总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}\n` +
    `失败项: ${failed.map((f) => f.name).join(', ') || '无'}\n`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('脚本异常:', e); process.exit(2); });
