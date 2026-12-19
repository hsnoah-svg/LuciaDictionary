const { chromium } = require('@playwright/test');
const OUT = 'screenshots/stage1/';
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  await page.goto('http://127.0.0.1:4322/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '01_home_wechat.png' });
  console.log('✔ 首页截图 (微信UA)');

  // 输入小学句子生成词卡
  await page.locator('#sentence-input').fill('I go to school by bus every day.');
  await page.locator('#go-btn').click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + '02_wordcards.png' });
  const cards = await page.locator('#word-list .word-card').count();
  console.log('✔ 词卡截图, 词卡数:', cards);

  // 单词本
  await page.locator('#nav-wordbook').evaluate(el => el.click());
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '03_wordbook.png' });
  console.log('✔ 单词本截图');

  // 闯关
  await page.locator('#nav-quiz').evaluate(el => el.click());
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '04_quiz.png' });
  console.log('✔ 闯关截图');

  // 常用句
  await page.locator('#nav-templates').evaluate(el => el.click());
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '05_templates.png' });
  console.log('✔ 常用句截图');

  console.log('浏览器能力:', JSON.stringify(await page.evaluate(() => ({
    speechSynthesis: 'speechSynthesis' in window,
    voices: window.speechSynthesis ? window.speechSynthesis.getVoices().length : 0,
    localStorage: 'localStorage' in window,
  }))));
  console.log('运行错误:', errors.length ? errors.join(' | ') : '无');
  await browser.close();
})();
