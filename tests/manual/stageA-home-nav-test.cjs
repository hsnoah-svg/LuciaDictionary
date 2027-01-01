/* A 批：儿童中文首页与信息架构收敛 · 专项自动化测试
 *
 * 微信 iPhone UA + 390x844 真实点击，另含 375x812 / 320x568 / 414x896 布局适配检查。
 * 覆盖任务书第四步：首页加载、可用学习入口打开、导航切换、返回操作、布局溢出、
 * 原有学习模块不失效、音频与测验关键回归、快速连点、建设中入口不伪装。
 *
 * 严格声明：普通浏览器 + 微信 UA 模拟不等同于 iPhone 微信真机验收；
 * 本测试只验证 DOM / 路由 / 调用参数这一代码层事实。
 */
const { chromium } = require('@playwright/test');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:54321';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49(0x1800312c) NetType/WIFI Language/zh_CN';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

const ENTRY_PAGES = [
  { goto: 'phonics', card: '自然拼读' },
  { goto: 'vocab', card: '高频词' },
  { goto: 'quiz', card: '单词测验' },
  { goto: 'wordbook', card: '我的生词本' },
  { goto: 'templates', card: '课堂用语' },
  { goto: 'settings', card: '学习记录' },
];
const NAV_ORDER = ['首页', '单词本', '词库', '拼读', '玩中学', '闯关', '常用句', '设置'];
const NAV_PG = ['home', 'wordbook', 'vocab', 'phonics', 'kids-fun', 'quiz', 'templates', 'settings'];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({
    userAgent: UA,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));

  // 音频 / TTS 调用桩：只记录实际发起的调用，不替代真机听音。
  await page.addInitScript(() => {
    window.__spoken = [];
    window.__audioPlays = [];
    const NativeU = window.SpeechSynthesisUtterance;
    if (NativeU) {
      const W = function (text) { const u = new NativeU(text); window.__spoken.push(u.text); return u; };
      W.prototype = NativeU.prototype;
      window.SpeechSynthesisUtterance = W;
    }
    const synth = window.speechSynthesis;
    if (synth) { try { synth.speak = () => {}; } catch (e) {} }
    const NativeAudio = window.Audio;
    if (NativeAudio) {
      const W = function (src) { const a = new NativeAudio(src); window.__audioPlays.push(String(src)); return a; };
      W.prototype = NativeAudio.prototype;
      window.Audio = W;
    }
  });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1200);

  // ===== 1. 首页正常加载 =====
  check('首页加载：#home-entry 可见', await page.locator('#home-entry').isVisible());
  const welcome = await page.locator('.he-welcome').innerText();
  check('首页突出品牌「地道英语口语屋」', welcome.includes('地道英语口语屋'), welcome.replace(/\n/g, ' / ').slice(0, 90));
  check('首页含中文欢迎语与引导', welcome.includes('想学哪个'));
  check('首屏默认激活首页 tab', await page.locator('#nav-home').getAttribute('aria-selected') === 'true');
  check('默认显示 #pg-home', await page.locator('#pg-home').isVisible());
  check('首页无 pageerror', errs.length === 0, errs.join(' | '));

  // ===== 2. 继续学习 / 进度基于真实数据（无记录不虚构） =====
  const cont0 = await page.locator('#he-continue-title').innerText();
  check('无记录时明确显示「还没有学习记录」', cont0.includes('还没有学习记录'), cont0);
  check('进度区已由控制器渲染', await page.locator('#he-progress').getAttribute('data-state') === 'ready');
  check('进度区为 3 项真实指标', await page.locator('.he-progress-item').count() === 3);
  const p0 = await page.locator('#he-progress').innerText();
  check('无记录时拼读显示 0 / 12 课', p0.includes('0 / 12 课'), p0.replace(/\n/g, ' '));

  // ===== 3. 8 个实际可用学习入口逐一打开 + 返回 =====
  const cards = await page.locator('.he-card').evaluateAll((els) => els.map((e) => ({
    goto: e.dataset.goto, sub: e.dataset.sub || '', name: e.querySelector('.he-card-name')?.textContent.trim(),
  })));
  check('首页模块卡片 = 8 个', cards.length === 8, JSON.stringify(cards.map(c => c.name)));
  const gotos = new Set(cards.map((c) => c.goto));
  check('卡片覆盖 8 个不同页面的入口子集', [...gotos].every((g) => NAV_PG.includes(g)), [...gotos].join(','));

  for (const c of ENTRY_PAGES) {
    const btn = page.locator(`.he-card[data-goto="${c.goto}"]`).first();
    await page.locator('#nav-home').click();
    await page.waitForTimeout(120);
    await btn.click();
    await page.waitForTimeout(260);
    const visible = await page.locator(`#pg-${c.goto}`).isVisible();
    const active = await page.locator(`#nav-${c.goto}`).getAttribute('aria-selected');
    check(`入口「${c.card}」打开对应页面`, visible && active === 'true', `pg=${c.goto} visible=${visible} selected=${active}`);
    // 返回首页
    await page.locator('#nav-home').click();
    await page.waitForTimeout(120);
    check(`入口「${c.card}」返回首页正常`, await page.locator('#pg-home').isVisible());
  }

  // 继续学习按钮
  await page.locator('#he-continue').click();
  await page.waitForTimeout(250);
  check('继续学习入口打开自然拼读', await page.locator('#pg-phonics').isVisible());
  await page.locator('#brand-home-btn').click();
  await page.waitForTimeout(150);
  check('品牌按钮返回首页正常', await page.locator('#pg-home').isVisible());

  // 玩中学两个真实子视图直达
  await page.locator('.he-card[data-goto="kids-fun"][data-sub="conversation"]').click();
  await page.waitForTimeout(300);
  check('情景口语直达 #kf-conversation-view', await page.locator('#kf-conversation-view').isVisible());
  check('情景口语时 #kf-game-view 隐藏', await page.locator('#kf-game-view').isHidden());
  await page.locator('#nav-home').click();
  await page.locator('.he-card[data-goto="kids-fun"][data-sub="game"]').click();
  await page.waitForTimeout(300);
  check('趣味闯关直达 #kf-game-view', await page.locator('#kf-game-view').isVisible());
  await page.locator('#nav-home').click();

  // ===== 4. 建设中入口不伪装 =====
  const building = await page.locator('.he-building').evaluate((e) => ({
    tag: e.tagName, goto: e.dataset.goto || '', text: e.textContent.replace(/\s+/g, ' ').trim(),
  }));
  check('听力训练标「建设中」且非按钮/无 data-goto', building.tag !== 'BUTTON' && !building.goto && building.text.includes('建设中'), JSON.stringify(building));

  // ===== 5. 底部 8 页签（名称/顺序/切换）保持不变 =====
  const navNames = await page.locator('.nav-item').allInnerTexts();
  check('底部导航仍为 8 个页签且名称顺序不变', JSON.stringify(navNames.map(x => x.trim())) === JSON.stringify(NAV_ORDER), navNames.map(x => x.trim()).join('/'));
  for (let i = 0; i < NAV_PG.length; i++) {
    await page.locator(`#nav-${NAV_PG[i]}`).click();
    await page.waitForTimeout(180);
    check(`导航切换到「${NAV_ORDER[i]}」`, await page.locator(`#pg-${NAV_PG[i]}`).isVisible());
  }
  await page.locator('#nav-home').click();

  // ===== 6. 原有学习模块关键回归 =====
  // 6.1 旧首页词典工具（原有 DOM / id / 功能未破坏）
  await page.locator('#sentence-input').fill('I go to school by bus every day.');
  await page.locator('#go-btn').click();
  await page.waitForTimeout(900);
  const wordCards = await page.locator('#word-list .word-card').count();
  check('原有「句子变单词卡」功能未失效', wordCards > 0, `wordCards=${wordCards}`);
  check('原有 #sentence-text 正常', (await page.locator('#sentence-text').innerText()).trim().length > 0);

  // 6.2 自然拼读 12 课 + 详情 8 环节 + 返回
  await page.locator('#nav-phonics').click();
  await page.waitForTimeout(350);
  const courseCount = await page.locator('.ph-course-card').count();
  check('自然拼读 12 课卡片仍在', courseCount === 12, `count=${courseCount}`);
  await page.locator('.ph-course-card[data-lesson="p11"]').click();
  await page.waitForTimeout(300);
  check('拼读详情 8 个教学环节齐全', await page.locator('#ph-stages .ph-stage').count() === 8);
  await page.locator('#ph-back').click();
  await page.waitForTimeout(200);
  check('拼读 #ph-back 返回课程列表', await page.locator('.ph-course-card').count() === 12);

  // 6.3 音频链路回归：拼读详情发音按钮实际发起播放调用
  await page.locator('.ph-course-card[data-lesson="p11"]').click();
  await page.waitForTimeout(250);
  const speakBtn = page.locator('#ph-stages .ph-speak[data-audio-state="ready"]').first();
  if (await speakBtn.count()) {
    await speakBtn.click();
    await page.waitForTimeout(300);
    const calls = await page.evaluate(() => ({ audio: window.__audioPlays.length, spoken: window.__spoken.length }));
    check('音频/发音调用链未被导航调整破坏', calls.audio + calls.spoken > 0, JSON.stringify(calls));
  } else {
    check('音频/发音调用链未被导航调整破坏', false, '未找到 ready 发音按钮');
  }
  await page.locator('#ph-back').click();

  // 6.4 测验 / 词库 / 生词本 / 常用句 / 设置 / 玩中学 页面有真实内容
  await page.locator('#nav-quiz').click(); await page.waitForTimeout(300);
  check('单词测验页正常渲染', (await page.locator('#quiz-content').innerText()).trim().length > 0);
  await page.locator('#nav-vocab').click(); await page.waitForTimeout(350);
  check('小学词库列表正常渲染', await page.locator('#kv-list .kv-card').count() > 0, `kvCard=${await page.locator('#kv-list .kv-card').count()}`);
  await page.locator('#nav-wordbook').click(); await page.waitForTimeout(300);
  check('生词本页正常渲染', await page.locator('#wb-list').isVisible());
  await page.locator('#nav-templates').click(); await page.waitForTimeout(400);
  check('课堂用语页正常渲染', await page.locator('#tpl-tabs').innerText().then(t => t.trim().length > 0));
  await page.locator('#nav-settings').click(); await page.waitForTimeout(300);
  check('设置/学习记录页正常渲染', (await page.locator('#pg-settings').innerText()).trim().length > 50);
  await page.locator('#nav-kids-fun').click(); await page.waitForTimeout(350);
  check('玩中学关卡列表正常渲染', await page.locator('#kg-level-list').innerText().then(t => t.trim().length > 0));
  await page.locator('#nav-home').click();

  // ===== 7. 真实进度回填（写入真实存储键，验证「继续学习」基于真实数据） =====
  await page.evaluate(() => {
    localStorage.setItem('kids-phonics-progress-al', JSON.stringify({ p01: { done: true } }));
    localStorage.setItem('lucia-wordbook', JSON.stringify([{ word: 'apple' }, { word: 'cat' }]));
    localStorage.setItem('lucia_daily_streak', '3');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const cont1 = await page.locator('#he-continue-title').innerText();
  check('有真实进度时显示「继续学 · 自然拼读 Bb」', cont1.includes('继续学') && cont1.includes('Bb') && cont1.includes('第 2 / 12 课'), cont1);
  const p1 = await page.locator('#he-progress').innerText();
  check('进度区读取真实拼读/生词本/连续天数', p1.includes('1 / 12 课') && p1.includes('2 个词') && p1.includes('3 天'), p1.replace(/\n/g, ' '));
  await page.locator('#he-continue').click();
  await page.waitForTimeout(250);
  check('有进度时继续学习入口仍指向自然拼读', await page.locator('#pg-phonics').isVisible());
  // 清理测试夹具，恢复真实无记录状态
  await page.evaluate(() => {
    localStorage.removeItem('kids-phonics-progress-al');
    localStorage.removeItem('lucia-wordbook');
    localStorage.removeItem('lucia_daily_streak');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);

  // ===== 8. 快速连点 =====
  for (let i = 0; i < 6; i++) {
    await page.locator('.he-card[data-goto="phonics"]').first().click({ timeout: 5000 });
    await page.locator('#nav-home').click({ timeout: 5000 });
  }
  await page.waitForTimeout(300);
  check('连续快速点击后回到首页且状态一致', await page.locator('#pg-home').isVisible() && await page.locator('#nav-home').getAttribute('aria-selected') === 'true');
  check('快速连点未产生 pageerror', errs.length === 0, errs.join(' | '));

  // ===== 9. 多尺寸布局 / 触摸目标 / 溢出 =====
  for (const vp of [{ width: 390, height: 844 }, { width: 375, height: 812 }, { width: 320, height: 568 }, { width: 414, height: 896 }]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(250);
    const m = await page.evaluate(() => {
      const de = document.documentElement;
      const grid = document.querySelector('.he-grid');
      const cardsEls = Array.from(document.querySelectorAll('.he-card'));
      const gb = grid?.getBoundingClientRect();
      const overflowCards = cardsEls.filter((c) => {
        const r = c.getBoundingClientRect();
        return r.right > (gb ? gb.right + 1 : de.clientWidth + 1) || r.left < (gb ? gb.left - 1 : -1);
      }).length;
      const navs = Array.from(document.querySelectorAll('.nav-item')).map((b) => Math.round(b.getBoundingClientRect().height));
      return {
        scrollWidth: de.scrollWidth, clientWidth: de.clientWidth,
        overflowCards, minNavH: Math.min(...navs),
        continueH: Math.round(document.querySelector('.he-continue')?.getBoundingClientRect().height || 0),
        minCardH: Math.min(...cardsEls.map((c) => Math.round(c.getBoundingClientRect().height))),
      };
    });
    check(`${vp.width}x${vp.height} 无横向溢出`, m.scrollWidth <= m.clientWidth + 1, JSON.stringify(m));
    check(`${vp.width}x${vp.height} 卡片不溢出网格`, m.overflowCards === 0, `overflow=${m.overflowCards}`);
    check(`${vp.width}x${vp.height} 导航触摸高度>=44px`, m.minNavH >= 44, `minNavH=${m.minNavH}`);
    check(`${vp.width}x${vp.height} 入口卡触摸高度>=44px`, m.minCardH >= 44 && m.continueH >= 44, `minCardH=${m.minCardH} continueH=${m.continueH}`);
  }

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  console.log(`\n===== A 批专项测试汇总: ${pass}/${results.length} PASS, ${fail} FAIL =====`);
  console.log(`pageerrors: ${errs.length}${errs.length ? ' | ' + errs.join(' | ') : ''}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
