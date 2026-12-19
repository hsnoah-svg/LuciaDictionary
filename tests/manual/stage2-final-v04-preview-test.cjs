const { chromium } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const OUT = 'screenshots/stage2-final-v04/';
fs.mkdirSync(OUT, { recursive: true });

const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';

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
  const url = 'file:///' + path.resolve('../reports/阶段2_内容样本最终修订预览_v0.4.html').replace(/\\/g, '/');
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(500);

  await page.screenshot({ path: OUT + '00_summary.png' });
  const body = await page.locator('body').innerText();
  console.log('版本 v0.4:', body.includes('v0.4-sample-final'));
  console.log('无「七大环节」:', !body.includes('七大'));
  console.log('八大环节表述:', body.includes('八大教学环节'));

  // A 词库
  await page.locator('.nav button').nth(1).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '01_vocab.png' });
  const vocab = await page.locator('#v-cats').innerText();
  const checks = ['/rɛd/', '/pɛn/', '/dɛsk/', '/hɛd/', '/frɛnd/', '/lɛɡ/', '/ˈjɛloʊ/', '/ˈsɛvən/', '/ˈɛlɪfənt/'];
  console.log('词库短e全部为/ɛ/:', checks.every(x => vocab.includes(x)), checks.filter(x => !vocab.includes(x)));
  console.log('词卡数:', await page.locator('#v-cats .word').count(), '| KPI:', (await page.locator('#v-kpi').innerText()).replace(/\n/g, ' '));

  // B 拼读
  await page.locator('.nav button').nth(2).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '02_phonics.png' });
  const ph = await page.locator('body').innerText();
  console.log('拼读含 Short e /ɛ/ 规范:', ph.includes('Short e') && ph.includes('/ɛ/'));
  console.log('软音C不归字母组合:', ph.includes('不归本课') && ph.includes('p21'));
  console.log('bed音素/ɛ/:', ph.includes('/b/ + /ɛ/ + /d/'));
  console.log('示范课数:', await page.locator('#p-detail .card.lesson').count());

  // C 口语
  await page.locator('.nav button').nth(3).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '03_conversation.png' });
  console.log('口语新台词保留:', (await page.locator('#c-detail').innerText()).includes('And what about you?'));

  // D 设计
  await page.locator('.nav button').nth(4).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '04_design.png' });
  console.log('设计表格:', await page.locator('#d-content table').count());
  console.log('TTS:', await page.evaluate(() => 'speechSynthesis' in window), '| 微信UA:', await page.evaluate(() => navigator.userAgent.includes('MicroMessenger')));
  console.log('运行错误:', errors.length ? errors.join(' | ') : '无');
  await browser.close();
})();
