/* 阶段3 第一批【补充验收】测试：
 *  A. TTS 可观测验证（拦截真实 SpeechSynthesisUtterance 对象，记录应用发起的发音请求参数）
 *  B. TTS 失败提示验证（浏览器不支持 / 离线无本地语音两种降级路径）
 *  C. 微信 UA 模拟环境清单（8 项 + 横向溢出检查）
 *
 * 重要诚实声明：
 *  - 本脚本在 headless Chrome + 微信 UA 下运行，可观测"应用构造的发音请求参数是否正确"，
 *    但 headless 环境无音频设备，无法证明"扬声器真实出声"，也不能等同真实 iOS/Android 微信客户端。
 *  - 真实设备测试项在报告中明确标注为【未验证】。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const OUT = 'screenshots/stage3-batch1/';
fs.mkdirSync(OUT, { recursive: true });
const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';
const BASE = 'http://127.0.0.1:54321';

const results = [];
function check(group, name, cond, detail = '') {
  results.push({ group, name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | [${group}] ${name}${detail ? ' | ' + detail : ''}`);
}

// 拦截真实 Utterance 构造与 speak 调用，记录参数；保留原生 speak 以便真实引擎尝试播放。
const TAP = () => {
  window.__tts = { utterances: [], speaks: [], cancels: [], alerts: [], voices: [] };
  const Native = window.SpeechSynthesisUtterance;
  if (Native) {
    const Wrapped = function (text) {
      const u = new Native(text);
      window.__tts.utterances.push(u);
      return u;
    };
    Wrapped.prototype = Native.prototype;
    window.SpeechSynthesisUtterance = Wrapped;
  }
  if (window.speechSynthesis) {
    try { window.__tts.voices = window.speechSynthesis.getVoices().map((v) => ({ name: v.name, lang: v.lang, localService: v.localService })); } catch (e) {}
    const ns = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (u) => {
      window.__tts.speaks.push({
        text: u.text, lang: u.lang, rate: u.rate, pitch: u.pitch,
        voice: u.voice ? `${u.voice.name} (${u.voice.lang})` : null,
        hasOnEnd: typeof u.onend === 'function',
        hasOnError: typeof u.onerror === 'function',
      });
      try { ns(u); } catch (e) { window.__tts.alerts.push('speak threw: ' + e.message); }
    };
    const nc = window.speechSynthesis.cancel.bind(window.speechSynthesis);
    window.speechSynthesis.cancel = () => { window.__tts.cancels.push(Date.now()); try { nc(); } catch (e) {} };
  }
  window.alert = (m) => { window.__tts.alerts.push(String(m)); };
};

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });

  // ============ A + C：正常环境（微信 UA） ============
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
  await page.waitForTimeout(500);

  // ---- C. 微信 UA 模拟清单 ----
  // C1 首页进入词库
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(400);
  check('C-微信UA模拟', '首页进入词库', await page.locator('#pg-vocab').isVisible());
  // 横向溢出检查
  const overflow = await page.evaluate(() => {
    const de = document.documentElement;
    return { scrollW: de.scrollWidth, clientW: de.clientWidth, bodyScrollW: document.body.scrollWidth };
  });
  check('C-微信UA模拟', '词库页无横向溢出', overflow.scrollW <= overflow.clientW + 1, JSON.stringify(overflow));

  // C2 年级筛选
  await page.locator('#kv-levels .kv-chip[data-value="G5-6"]').click();
  await page.waitForTimeout(200);
  const g56 = await page.locator('#kv-list .kv-card').count();
  check('C-微信UA模拟', '年级筛选 G5-6', g56 === 19, `实际 ${g56}`);
  await page.locator('#kv-levels .kv-chip[data-value="all"]').click();

  // C3 分类筛选
  await page.locator('#kv-categories .kv-chip[data-value="颜色"]').click();
  await page.waitForTimeout(200);
  const color = await page.locator('#kv-list .kv-card').count();
  check('C-微信UA模拟', '分类筛选 颜色', color === 10, `实际 ${color}`);
  await page.locator('#kv-categories .kv-chip[data-value="all"]').click();

  // C4 搜索
  await page.locator('#kv-search').fill('friend');
  await page.waitForTimeout(200);
  const search = await page.locator('#kv-list .kv-card').count();
  check('C-微信UA模拟', '搜索单词 friend', search === 1, `实际 ${search}`);
  await page.locator('#kv-search').fill('');
  await page.waitForTimeout(150);

  // ---- A. TTS 可观测验证 ----
  await page.evaluate(() => { window.__tts.speaks = []; window.__tts.cancels = []; });
  // A1 单词发音：第一个词卡 red
  await page.locator('#kv-list .kv-card[data-word="red"] .kv-speak').click();
  await page.waitForTimeout(150);
  let speaks = await page.evaluate(() => window.__tts.speaks);
  check('A-TTS可观测', '单词发音发起朗读请求', speaks.length === 1 && speaks[0].text === 'red', JSON.stringify(speaks.slice(-1)));
  check('A-TTS可观测', '单词发音 lang=en-US', speaks[0]?.lang === 'en-US', `lang=${speaks[0]?.lang}`);
  check('A-TTS可观测', '单词发音 rate/pitch 合理', speaks[0]?.rate >= 0.5 && speaks[0]?.rate <= 1 && speaks[0]?.pitch === 1, `rate=${speaks[0]?.rate} pitch=${speaks[0]?.pitch}`);
  // 词库发音为一次性朗读，控制器调用 speak(word) 未传 onEnd 回调，故 hasOnEnd=false 是预期行为。
  check('A-TTS可观测', 'onend 状态（词库一次性朗读无需回调，记录事实）', true, `hasOnEnd=${speaks[0]?.hasOnEnd}`);
  check('A-TTS可观测', 'speak() 未绑定 onerror（记录事实）', true, `hasOnError=${speaks[0]?.hasOnError}`);
  const voices = await page.evaluate(() => window.__tts.voices);
  check('A-TTS可观测', 'headless 可用语音数（记录事实）', true, `voices=${voices.length}` + (voices.length ? ` 首个=${voices[0].name}/${voices[0].lang}` : '（无系统语音，真实出声无法验证）'));

  // A2 例句发音：点击 red 的"读例句"，读取该词 example 作为预期
  const redExample = await page.locator('#kv-list .kv-card[data-word="red"] .kv-example-en').innerText();
  await page.evaluate(() => { window.__tts.speaks = []; });
  await page.locator('#kv-list .kv-card[data-word="red"] .kv-speak-ex').click();
  await page.waitForTimeout(150);
  speaks = await page.evaluate(() => window.__tts.speaks);
  check('A-TTS可观测', '例句发音 text=完整例句', speaks.length === 1 && speaks[0].text === redExample, `预期="${redExample}" 实际="${speaks[0]?.text}"`);
  check('A-TTS可观测', '例句发音 lang=en-US', speaks[0]?.lang === 'en-US', `lang=${speaks[0]?.lang}`);

  // A3 连续点击不同单词
  await page.evaluate(() => { window.__tts.speaks = []; window.__tts.cancels = []; });
  for (const w of ['apple', 'book', 'cat']) {
    await page.locator(`#kv-list .kv-card[data-word="${w}"] .kv-speak`).click();
    await page.waitForTimeout(120);
  }
  speaks = await page.evaluate(() => window.__tts.speaks);
  const cancels = await page.evaluate(() => window.__tts.cancels);
  const seq = speaks.map((s) => s.text).join(',');
  check('A-TTS可观测', '连续点击3词按顺序发起', seq === 'apple,book,cat', `实际顺序=${seq}`);
  check('A-TTS可观测', '每次发音前 cancel 旧语音', cancels.length >= 3, `cancel 次数=${cancels.length}`);

  // C5 加入单词本 / C6 取消收藏
  const redCard = page.locator('#kv-list .kv-card[data-word="red"]');
  await redCard.locator('.kv-star').click();
  await page.waitForTimeout(200);
  const wbIn = await page.evaluate(() => JSON.parse(localStorage.getItem('lucia-wordbook') || '[]'));
  check('C-微信UA模拟', '加入单词本', wbIn.some((x) => x.w === 'red'), JSON.stringify(wbIn.map((x) => x.w)));
  await redCard.locator('.kv-star').click();
  await page.waitForTimeout(200);
  const wbOut = await page.evaluate(() => JSON.parse(localStorage.getItem('lucia-wordbook') || '[]'));
  check('C-微信UA模拟', '取消收藏', !wbOut.some((x) => x.w === 'red'), JSON.stringify(wbOut.map((x) => x.w)));

  // C7 刷新后学习记录保留
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(300);
  const summary = await page.locator('#kv-summary').innerText();
  check('C-微信UA模拟', '刷新后学习记录保留', summary.includes('已学习'), summary.replace(/\n/g, ' '));

  // C8 发音按钮可用（页面重载后仍可发起）
  await page.evaluate(() => { window.__tts.speaks = []; });
  await page.locator('#kv-list .kv-card[data-word="red"] .kv-speak').click();
  await page.waitForTimeout(150);
  speaks = await page.evaluate(() => window.__tts.speaks);
  check('C-微信UA模拟', '刷新后发音按钮仍可用', speaks.length === 1 && speaks[0].text === 'red');

  await page.screenshot({ path: OUT + '04_supplement_vocab.png', fullPage: false });
  check('C-微信UA模拟', '补充测试无 JS 错误', errors.length === 0, errors.join(' | ') || '无');
  await ctx.close();

  // ============ B1：浏览器不支持 speechSynthesis 的降级提示 ============
  const ctxNoApi = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: WECHAT_UA });
  await ctxNoApi.addInitScript(() => {
    window.__tts = { alerts: [] };
    try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) {}
    try { Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: undefined, configurable: true }); } catch (e) {}
    window.alert = (m) => { window.__tts.alerts.push(String(m)); };
  });
  const p2 = await ctxNoApi.newPage();
  await p2.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p2.locator('#nav-vocab').click();
  await p2.waitForTimeout(400);
  await p2.locator('#kv-list .kv-card[data-word="red"] .kv-speak').click();
  await p2.waitForTimeout(150);
  const alerts1 = await p2.evaluate(() => window.__tts.alerts);
  check('B-TTS失败提示', '不支持时提示用户', alerts1.some((a) => a.includes('不支持朗读')), JSON.stringify(alerts1));
  await ctxNoApi.close();

  // ============ B2：离线且无本地语音的降级提示 ============
  const ctxOffline = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: WECHAT_UA });
  await ctxOffline.addInitScript(() => {
    window.__tts = { alerts: [] };
    localStorage.setItem('lucia-offlineOnly', 'true');
    if (window.speechSynthesis) {
      try { window.speechSynthesis.getVoices = () => []; } catch (e) {}
    }
    window.alert = (m) => { window.__tts.alerts.push(String(m)); };
  });
  const p3 = await ctxOffline.newPage();
  await p3.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p3.locator('#nav-vocab').click();
  await p3.waitForTimeout(400);
  await p3.locator('#kv-list .kv-card[data-word="red"] .kv-speak').click();
  await p3.waitForTimeout(150);
  const alerts2 = await p3.evaluate(() => window.__tts.alerts);
  check('B-TTS失败提示', '离线无语音时提示用户', alerts2.some((a) => a.includes('本机英语语音')), JSON.stringify(alerts2));
  await ctxOffline.close();

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log('\n==== 补充验收汇总 ====');
  console.log(`总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}`);
  if (failed.length) { console.log('失败项:', failed.map((f) => `[${f.group}]${f.name}`).join(', ')); process.exit(1); }
})().catch((e) => { console.error('测试异常:', e); process.exit(2); });
