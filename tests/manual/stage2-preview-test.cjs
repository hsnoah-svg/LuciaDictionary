const { chromium } = require('@playwright/test');
const path = require('path');
const OUT = 'screenshots/stage2/';
const fs = require('fs'); fs.mkdirSync(OUT, {recursive:true});
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 480, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  const url = 'file:///' + path.resolve('../reports/阶段2_内容样本预览.html').replace(/\\/g,'/');
  await page.goto(url, {waitUntil:'load'});
  await page.waitForTimeout(500);
  // A词库
  await page.screenshot({path:OUT+'01_vocab.png', fullPage:false});
  const kpi = await page.locator('#v-kpi').innerText();
  const wordCount = await page.locator('#v-cats .word').count();
  console.log('A词库 - KPI:', kpi.replace(/\n/g,' '), '| 词卡数:', wordCount);
  // B拼读
  await page.locator('.nav button').nth(1).click();
  await page.waitForTimeout(300);
  await page.screenshot({path:OUT+'02_phonics.png'});
  console.log('B拼读 - 目录行:', await page.locator('#p-outline tr').count(), '| 示范课:', await page.locator('#p-detail .card').count());
  // C口语
  await page.locator('.nav button').nth(2).click();
  await page.waitForTimeout(300);
  await page.screenshot({path:OUT+'03_conversation.png'});
  console.log('C口语 - 主题行:', await page.locator('#c-outline tr').count(), '| 示范主题:', await page.locator('#c-detail .card').count(), '| 对话行:', await page.locator('#c-detail .dlg').count());
  // D设计
  await page.locator('.nav button').nth(3).click();
  await page.waitForTimeout(300);
  await page.screenshot({path:OUT+'04_design.png'});
  console.log('D设计 - 表格数:', await page.locator('#d-content table').count());
  console.log('TTS支持:', await page.evaluate(()=>'speechSynthesis' in window));
  console.log('运行错误:', errors.length?errors.join(' | '):'无');
  await browser.close();
})();
