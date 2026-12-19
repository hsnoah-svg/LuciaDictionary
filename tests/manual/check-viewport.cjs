const { chromium } = require('@playwright/test');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto('http://127.0.0.1:4322/', { waitUntil: 'networkidle' });
  const m = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, innerWidth: window.innerWidth, title: document.title, navItems: Array.from(document.querySelectorAll('.nav-item')).map(x=>x.textContent.trim()) }));
  console.log(JSON.stringify(m, null, 2));
  await browser.close();
})();
