const { chromium } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const OUT = 'screenshots/stage2-revised/';
fs.mkdirSync(OUT, { recursive: true });

// 微信内置浏览器 UA（iPhone）
const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: WECHAT_UA,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const url = 'file:///' + path.resolve('../reports/阶段2_内容样本修订预览.html').replace(/\\/g, '/');
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(500);

  // 0 修订说明
  await page.screenshot({ path: OUT + '00_summary.png' });
  console.log('修订说明卡片:', await page.locator('#rev-summary .card').count());

  // A 词库
  await page.locator('.nav button').nth(1).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '01_vocab.png' });
  const kpi = await page.locator('#v-kpi').innerText();
  console.log('A词库 - KPI:', kpi.replace(/\n/g, ' '), '| 词卡:', await page.locator('#v-cats .word').count());

  // B 拼读
  await page.locator('.nav button').nth(2).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '02_phonics.png' });
  console.log('B拼读 - 术语:', await page.locator('#p-term tr').count(), '| 目录:', await page.locator('#p-outline tr').count(), '| 示范课:', await page.locator('#p-detail .card.lesson').count());

  // C 口语
  await page.locator('.nav button').nth(3).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '03_conversation.png' });
  console.log('C口语 - 主题:', await page.locator('#c-outline tr').count(), '| 示范主题:', await page.locator('#c-detail > .card').count(), '| 对话行:', await page.locator('#c-detail .dlg').count());

  // D 设计
  await page.locator('.nav button').nth(4).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '04_design.png' });
  console.log('D设计 - 表格:', await page.locator('#d-content table').count());

  console.log('TTS支持:', await page.evaluate(() => 'speechSynthesis' in window));
  console.log('UA含MicroMessenger:', await page.evaluate(() => navigator.userAgent.includes('MicroMessenger')));
  console.log('运行错误:', errors.length ? errors.join(' | ') : '无');
  await browser.close();
})();
