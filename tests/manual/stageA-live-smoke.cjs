/* A 批 · 线上部署冒烟（真实 shareLink + 微信 iPhone UA）
 * 只读点击验证：首页入口、导航切换、返回、布局溢出、无 pageerror。
 * 严格声明：普通浏览器模拟不等同于 iPhone 微信真机验收。
 */
const { chromium } = require('@playwright/test');
const URL = 'https://kids-english-house-76856.app.workbuddy.host/?sharecode=QWKLKFL3ZD';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49(0x1800312c) NetType/WIFI Language/zh_CN';
const out = [];
const check = (n, c, d = '') => { out.push(!!c); console.log(`${c ? 'PASS' : 'FAIL'} | ${n}${d ? ' | ' + d : ''}`); };

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ userAgent: UA, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1500);

  check('线上首页加载 #home-entry', await page.locator('#home-entry').isVisible());
  check('线上首页品牌文案', (await page.locator('.he-welcome').innerText()).includes('地道英语口语屋'));
  check('线上进度区已渲染', await page.locator('#he-progress').getAttribute('data-state') === 'ready');
  check('线上模块卡片 8 个', await page.locator('.he-card').count() === 8);
  check('线上底部导航仍 8 项', await page.locator('.nav-item').count() === 8);

  for (const [goto, name] of [['phonics', '自然拼读'], ['vocab', '高频词'], ['quiz', '单词测验'], ['wordbook', '我的生词本'], ['templates', '课堂用语'], ['settings', '学习记录']]) {
    await page.locator(`#nav-home`).click();
    await page.locator(`.he-card[data-goto="${goto}"]`).first().click();
    await page.waitForTimeout(300);
    check(`线上入口「${name}」可打开`, await page.locator(`#pg-${goto}`).isVisible());
  }
  await page.locator('#nav-home').click();
  await page.locator('.he-card[data-goto="kids-fun"][data-sub="conversation"]').click();
  await page.waitForTimeout(350);
  check('线上「情景口语」直达口语子视图', await page.locator('#kf-conversation-view').isVisible());
  await page.locator('#brand-home-btn').click();
  await page.waitForTimeout(200);
  check('线上返回首页正常', await page.locator('#pg-home').isVisible());

  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check('线上无横向溢出', m.sw <= m.cw + 1, JSON.stringify(m));
  check('线上无 pageerror', errs.length === 0, errs.join(' | '));
  console.log(`\n===== 线上冒烟: ${out.filter(Boolean).length}/${out.length} PASS =====`);
  await browser.close();
  process.exit(out.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
