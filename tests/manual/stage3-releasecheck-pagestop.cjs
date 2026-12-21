/* 聚焦验证：底部导航离开"玩中学"页面时，完整对话是否仍在后台继续朗读 */
const { chromium } = require('@playwright/test');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:54325';
const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';

const TAP = () => {
  window.__spoken = [];
  window.__cancelCount = 0;
  const Native = window.SpeechSynthesisUtterance;
  if (Native) {
    const W = function (text) { window.__spoken.push(text); return new Native(text); };
    W.prototype = Native.prototype;
    window.SpeechSynthesisUtterance = W;
  }
  if (window.speechSynthesis) {
    const orig = window.speechSynthesis.cancel.bind(window.speechSynthesis);
    window.speechSynthesis.cancel = function () { window.__cancelCount++; return orig(); };
    window.speechSynthesis.speak = () => {};
  }
};

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: WECHAT_UA,
  });
  await ctx.addInitScript(TAP);
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(200);
  await page.locator('#kf-tab-conversation').click();
  await page.waitForTimeout(150);
  await page.locator('.kc-topic-card[data-topic="t01"]').click();
  await page.waitForTimeout(150);
  await page.locator('#kc-mode-full').click();
  await page.waitForTimeout(150);

  await page.evaluate(() => { window.__spoken = []; window.__cancelCount = 0; });
  await page.locator('#kc-play-all').click();
  await page.waitForTimeout(1000);
  const atLeave = await page.evaluate(() => ({ spoken: window.__spoken.slice(), cancels: window.__cancelCount }));
  console.log('离开页面前(播放1秒):', JSON.stringify(atLeave));

  // 通过底部导航离开玩中学页面
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(5000);
  const afterLeave = await page.evaluate(() => ({ spoken: window.__spoken.slice(), cancels: window.__cancelCount }));
  console.log('离开页面后(词库页停留5秒):', JSON.stringify(afterLeave));
  console.log('离开后新增朗读句数:', afterLeave.spoken.length - atLeave.spoken.length);

  // 切回玩中学，观察停留视图与播放按钮状态
  await page.locator('#nav-kids-fun').click();
  await page.waitForTimeout(300);
  const backState = await page.evaluate(() => ({
    detailHidden: document.getElementById('kc-detail')?.hidden,
    homeHidden: document.getElementById('kc-home')?.hidden,
    playAllExists: !!document.getElementById('kc-play-all'),
    playAllData: document.getElementById('kc-play-all')?.dataset.playing,
    convViewHidden: document.getElementById('kf-conversation-view')?.hidden,
  }));
  console.log('切回玩中学后视图状态:', JSON.stringify(backState));

  const grew = afterLeave.spoken.length > atLeave.spoken.length;
  console.log('\n结论: 页面切换后', grew ? '仍在后台继续朗读 —— 属真实问题' : '已停止朗读 —— 正常');
  await browser.close();
  process.exit(grew ? 1 : 0);
})().catch(e => { console.error('异常:', e); process.exit(2); });
