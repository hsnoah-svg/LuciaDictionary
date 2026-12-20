/* 阶段3 第一批真实功能测试：词库 / 单词本 / 发音 / 筛选 / 学习记录
 * 全部为真实交互与真实 DOM / localStorage 断言，非静态截图。
 * 微信内置浏览器 UA + 390x844 手机视口。
 */
const { chromium } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const OUT = 'screenshots/stage3-batch1/';
fs.mkdirSync(OUT, { recursive: true });
const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';
const BASE = 'http://127.0.0.1:54321';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true, hasTouch: true, userAgent: WECHAT_UA,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  // ---- 0. 导航结构：6 个 tab，词库存在 ----
  const navNames = await page.locator('.nav-item').allInnerTexts();
  check('导航含词库tab', navNames.some((n) => n.includes('词库')), navNames.join('/'));

  // 进入词库页（真实点击）
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(500);
  check('词库页可见', await page.locator('#pg-vocab').isVisible());
  await page.screenshot({ path: OUT + '01_vocab_all.png', fullPage: false });

  // ---- 1. 词库数据：100 词全部渲染 ----
  const cardCount = await page.locator('#kv-list .kv-card').count();
  check('词库渲染100词', cardCount === 100, `实际 ${cardCount}`);
  const countText = await page.locator('#kv-count').innerText();
  check('计数显示100/100', countText.includes('100 / 100'), countText);

  // ---- 2. 词卡字段完整（英文/音标/词性/中文/例句）----
  const firstCard = page.locator('#kv-list .kv-card').first();
  const wordEn = await firstCard.locator('.kv-word-en').innerText();
  const phonetic = await firstCard.locator('.kv-phonetic').innerText();
  const pos = await firstCard.locator('.kv-tag-pos').innerText();
  const meaning = await firstCard.locator('.kv-meaning').innerText();
  const exEn = await firstCard.locator('.kv-example-en').innerText();
  const exZh = await firstCard.locator('.kv-example-zh').innerText();
  check('词卡五要素齐全', !!(wordEn && phonetic && pos && meaning && exEn && exZh),
    `${wordEn} ${phonetic} ${pos} ${meaning} / ${exEn}`);

  // ---- 3. 年级筛选（真实点击）----
  await page.locator('#kv-levels .kv-chip[data-value="G5-6"]').click();
  await page.waitForTimeout(250);
  const g56 = await page.locator('#kv-list .kv-card').count();
  check('G5-6筛选=19词', g56 === 19, `实际 ${g56}`);
  await page.screenshot({ path: OUT + '02_filter_g56.png', fullPage: false });

  // ---- 4. 分类筛选叠加（真实点击）----
  await page.locator('#kv-levels .kv-chip[data-value="all"]').click();
  await page.waitForTimeout(150);
  await page.locator('#kv-categories .kv-chip[data-value="颜色"]').click();
  await page.waitForTimeout(250);
  const colorCount = await page.locator('#kv-list .kv-card').count();
  check('颜色分类筛选=10词', colorCount === 10, `实际 ${colorCount}`);

  // ---- 5. 搜索（真实输入）----
  await page.locator('#kv-categories .kv-chip[data-value="all"]').click();
  await page.locator('#kv-search').fill('friend');
  await page.waitForTimeout(250);
  const searchCount = await page.locator('#kv-list .kv-card').count();
  check('搜索friend=1词', searchCount === 1, `实际 ${searchCount}`);
  await page.locator('#kv-search').fill('');
  await page.waitForTimeout(200);

  // ---- 6. 发音（注入TTS桩，验证真实调用）----
  await page.evaluate(() => {
    window.__spoken = [];
    if (window.speechSynthesis) {
      window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); };
    }
  });
  await page.locator('#kv-list .kv-card').first().locator('.kv-speak').click();
  await page.waitForTimeout(150);
  const spoken = await page.evaluate(() => window.__spoken || []);
  check('发音按钮触发TTS', spoken.length >= 1 && spoken[0] === 'red', JSON.stringify(spoken));

  // ---- 7. 收藏（真实点击 + localStorage 真实变化）----
  const redCard = page.locator('#kv-list .kv-card[data-word="red"]');
  await redCard.locator('.kv-star').click();
  await page.waitForTimeout(250);
  const wbAfterStar = await page.evaluate(() => JSON.parse(localStorage.getItem('lucia-wordbook') || '[]'));
  check('收藏写入单词本', wbAfterStar.some((x) => x.w === 'red'), JSON.stringify(wbAfterStar.map((x) => x.w)));
  const starActive = await redCard.locator('.kv-star').getAttribute('class');
  check('收藏星标高亮', starActive.includes('active'));
  await page.screenshot({ path: OUT + '03_starred.png', fullPage: false });

  // ---- 8. 学习记录（发音/收藏后 localStorage 真实写入）----
  const progress = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-vocab-progress') || '{}'));
  check('学习记录已保存', !!progress.red && progress.red.s >= 1 && progress.red.l >= 1,
    JSON.stringify(progress.red));

  // ---- 9. 取消收藏（真实点击）----
  await redCard.locator('.kv-star').click();
  await page.waitForTimeout(250);
  const wbAfterUnstar = await page.evaluate(() => JSON.parse(localStorage.getItem('lucia-wordbook') || '[]'));
  check('取消收藏移出单词本', !wbAfterUnstar.some((x) => x.w === 'red'), JSON.stringify(wbAfterUnstar.map((x) => x.w)));

  // ---- 10. 刷新后学习记录持久化 ----
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(400);
  const summaryText = await page.locator('#kv-summary').innerText();
  check('刷新后学习记录仍在', summaryText.includes('已学习'), summaryText.replace(/\n/g, ' '));
  const learnedNum = await page.locator('#kv-summary .kv-stat').nth(1).locator('.kv-stat-num').innerText();
  check('已学习计数≥1', Number(learnedNum) >= 1, learnedNum);

  // ---- 11. 键盘导航回归：首页 ArrowRight -> 第二个tab（单词本），未被词库tab破坏 ----
  await page.locator('#nav-home').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);
  const focusedId = await page.evaluate(() => document.activeElement?.id);
  check('键盘导航首页→单词本未破坏', focusedId === 'nav-wordbook', `focused=${focusedId}`);

  // ---- 12. 无 JS 错误 ----
  check('无JS运行错误', errors.length === 0, errors.join(' | ') || '无');

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log('\n==== 汇总 ====');
  console.log(`总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}`);
  if (failed.length) { console.log('失败项:', failed.map((f) => f.name).join(', ')); process.exit(1); }
})().catch((e) => { console.error('测试异常:', e); process.exit(2); });
