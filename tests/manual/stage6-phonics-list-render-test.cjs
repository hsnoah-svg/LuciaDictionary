/* iOS 修复批 · 自然拼读课程列表「真实渲染」专项回归
 * 关注点：不是课程 JSON 里有没有数据，而是拼读页 DOM 里是否真的生成十二张卡片、
 * 卡片可见可点、每课详情八个环节齐全、返回/切页签/刷新后仍正常；
 * 并覆盖本次故障的两个触发条件：旧缓存三课 JSON、课程 JSON 请求失败。
 * 微信内置浏览器 UA（iPhone）+ 390x844 真实点击。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:54321';
const OUT = 'screenshots/stage6-phonics-list-fix/';
fs.mkdirSync(OUT, { recursive: true });

const WECHAT_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';

const LESSONS = [
  { id: 'p01', badge: 'Aa', title: '字母 A a：短音 /æ/' },
  { id: 'p02', badge: 'Bb', title: '字母 B b：音 /b/' },
  { id: 'p03', badge: 'Cc', title: '字母 C c：硬音 /k/ 与软音 /s/' },
  { id: 'p04', badge: 'Dd', title: '字母 D d：音 /d/' },
  { id: 'p05', badge: 'Ee', title: '字母 E e：短音 /ɛ/' },
  { id: 'p06', badge: 'Ff', title: '字母 F f：音 /f/' },
  { id: 'p07', badge: 'Gg', title: '字母 G g：硬音 /ɡ/' },
  { id: 'p08', badge: 'Hh', title: '字母 H h：音 /h/' },
  { id: 'p09', badge: 'Ii', title: '字母 I i：短音 /ɪ/' },
  { id: 'p10', badge: 'Jj', title: '字母 J j：音 /dʒ/' },
  { id: 'p11', badge: 'Kk', title: '字母 K k：音 /k/' },
  { id: 'p12', badge: 'Ll', title: '字母 L l：音 /l/' },
];

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

const TAP = () => {
  window.__spoken = [];
  const Native = window.SpeechSynthesisUtterance;
  if (Native) {
    const W = function (text) {
      const u = new Native(text);
      window.__spoken.push(u.text);
      return u;
    };
    W.prototype = Native.prototype;
    window.SpeechSynthesisUtterance = W;
  }
  const synth = window.speechSynthesis;
  if (synth) {
    try {
      synth.speak = () => {};
    } catch (e) {}
  }
};

async function newPage(browser, { url = BASE, routes } = {}) {
  const context = await browser.newContext({
    userAgent: WECHAT_UA,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
  });
  await context.addInitScript(TAP);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (routes) await routes(page);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  return { context, page, errors };
}

async function cardSnapshot(page) {
  return page.evaluate(() => {
    const list = document.querySelector('#ph-course-list');
    const cards = Array.from(document.querySelectorAll('.ph-course-card'));
    return {
      progress: (document.querySelector('#ph-progress')?.innerText || '').replace(/\s+/g, ' ').trim(),
      cards: cards.map((c) => {
        const r = c.getBoundingClientRect();
        const cs = getComputedStyle(c);
        return {
          id: c.dataset.lesson,
          badge: c.querySelector('.ph-course-letter')?.textContent || '',
          name: c.querySelector('.ph-course-name')?.textContent || '',
          state: c.querySelector('.ph-course-state')?.textContent || '',
          w: Math.round(r.width),
          h: Math.round(r.height),
          display: cs.display,
          visibility: cs.visibility,
          opacity: cs.opacity,
        };
      }),
      listDisplay: list ? getComputedStyle(list).display : null,
      diag: !!document.querySelector('#audio-diagnostics'),
    };
  });
}

function assertSixCards(label, snap) {
  check(`${label}：课程列表容器为 flex 且可见`, snap.listDisplay === 'flex', String(snap.listDisplay));
  check(`${label}：DOM 中真实生成 12 张课程卡片`, snap.cards.length === 12, `实际 ${snap.cards.length}`);
  check(`${label}：进度区已渲染「已完成 x / 12 课」`, /已完成 \d+ \/ 12 课/.test(snap.progress), snap.progress);
  for (const L of LESSONS) {
    const c = snap.cards.find((x) => x.id === L.id);
    check(
      `${label}：${L.id} 卡片（${L.badge}）存在且含名称/状态/可见尺寸`,
      !!c &&
        c.badge === L.badge &&
        c.name === L.title &&
        /未完成|已完成/.test(c.state) &&
        c.w >= 300 &&
        c.h >= 60 &&
        c.display !== 'none' &&
        c.visibility === 'visible' &&
        c.opacity !== '0',
      c ? `${c.badge} | ${c.name} | ${c.state} | ${c.w}x${c.h}` : 'missing',
    );
  }
}

async function describeStages(page, L) {
  return page.evaluate(() => ({
    stages: Array.from(document.querySelectorAll('#ph-stages .ph-stage')).map((s) => {
      const r = s.getBoundingClientRect();
      return {
        title: s.querySelector('.ph-stage-title')?.innerText.replace(/\s+/g, ' ').trim() || '',
        h: Math.round(r.height),
      };
    }),
    detailTitle: document.querySelector('.ph-detail-title')?.innerText.replace(/\s+/g, ' ').trim() || '',
    homeHidden: document.querySelector('#ph-home')?.hidden,
    detailHidden: document.querySelector('#ph-detail')?.hidden,
  }));
}

const EXPECTED_STAGES = [
  '学习目标', '名称、发音与音素', '发音指导', '例词',
  '拼读过程', '听音辨音', '互动练习', '课后复习',
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  // ===== A. 正常网络：十二张卡片真实渲染、逐课进入详情、返回、切页签、刷新 =====
  console.log('\n--- A. 十二张课程卡片渲染与交互 ---');
  const A = await newPage(browser);
  const page = A.page;
  await page.locator('#nav-phonics').click();
  await page.waitForSelector('.ph-course-card', { timeout: 8000 });
  await page.waitForTimeout(300);
  let snap = await cardSnapshot(page);
  assertSixCards('首屏', snap);
  check('默认儿童界面不出现「音频诊断」面板', snap.diag === false);
  await page.screenshot({ path: OUT + '01_six_cards_home.png', fullPage: false });

  // 每课进入详情：八个教学环节
  for (const L of LESSONS) {
    await page.locator(`.ph-course-card[data-lesson="${L.id}"]`).click();
    await page.waitForTimeout(180);
    const d = await describeStages(page, L);
    const titles = d.stages.map((s) => s.title.replace(/^\d+\s*\S*\s*/, ''));
    const okStages =
      d.stages.length === 8 &&
      EXPECTED_STAGES.every((name, i) => titles[i]?.includes(name)) &&
      d.stages.every((s) => s.h > 20);
    check(
      `${L.id} 点击后进入详情且 8 个教学环节全部渲染`,
      d.homeHidden === true && d.detailHidden === false && d.detailTitle.includes(L.title) && okStages,
      `标题=${d.detailTitle} 环节=${d.stages.length} [${titles.join(' / ')}]`,
    );
    if (L.id === 'p04') {
      await page.screenshot({ path: OUT + '02_p04_detail_stages.png', fullPage: false });
      // 完整八环节截图：滚动累加
      const full = await page.evaluate(() => {
        const el = document.querySelector('#ph-detail');
        return el ? el.getBoundingClientRect().height : 0;
      });
      await page.setViewportSize({ width: 390, height: Math.max(844, Math.min(6000, Math.ceil(full) + 120)) });
      await page.screenshot({ path: OUT + '03_p04_detail_full.png', fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.locator('#ph-back').click();
    await page.waitForTimeout(180);
    check(
      `${L.id} 返回课程列表后首页可见`,
      (await page.locator('#ph-home').isVisible()) && (await page.locator('.ph-course-card').count()) === 12,
    );
  }

  // 切页签后重新进入
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(200);
  await page.locator('#nav-phonics').click();
  await page.waitForTimeout(300);
  assertSixCards('切换页签后重新进入', await cardSnapshot(page));

  // 刷新页面后
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await page.locator('#nav-phonics').click();
  await page.waitForSelector('.ph-course-card', { timeout: 8000 });
  await page.waitForTimeout(300);
  assertSixCards('刷新页面后', await cardSnapshot(page));
  await page.screenshot({ path: OUT + '04_after_reload.png', fullPage: false });
  check('正常流程无 JS 运行时错误', A.errors.length === 0, A.errors.join(' | '));

  // 请求地址带内容版本号（穿透旧缓存）
  const assetReqs = [];
  const B = await newPage(browser, {
    routes: async (p) => {
      p.on('request', (r) => {
        if (r.url().includes('phonics-curriculum.json')) assetReqs.push(r.url());
      });
    },
  });
  await B.page.locator('#nav-phonics').click();
  await B.page.waitForSelector('.ph-course-card', { timeout: 8000 });
  check(
    '课程 JSON 请求带内容版本号 v=',
    assetReqs.some((u) => /phonics-curriculum\.json\?v=/.test(u)),
    assetReqs.join(' , '),
  );
  await B.context.close();
  await A.context.close();

  // ===== C. 开发诊断模式：?audioDiag=1 才显示面板 =====
  console.log('\n--- C. 音频诊断面板只在开发模式显示 ---');
  const C = await newPage(browser, { url: `${BASE}?audioDiag=1` });
  await C.page.locator('#nav-phonics').click();
  await C.page.waitForSelector('.ph-course-card', { timeout: 8000 });
  const diagText = await C.page.locator('#audio-diagnostics').innerText().catch(() => '');
  check('?audioDiag=1 时诊断面板出现且包含四状态', diagText.includes('音频诊断') && diagText.includes('手机实际出声'));
  check('?audioDiag=1 时十二张卡片照常渲染', (await C.page.locator('.ph-course-card').count()) === 12);
  await C.page.screenshot({ path: OUT + '05_dev_audio_diag.png', fullPage: false });
  await C.context.close();

  // ===== D. 旧缓存三课 JSON：自动穿透重试后仍渲染十二张卡片 =====
  console.log('\n--- D. 模拟旧缓存（仅 p01–p03）JSON ---');
  const OLD = (() => {
    const cur = JSON.parse(fs.readFileSync('public/assets/phonics-curriculum.json', 'utf8'));
    cur.detailed_lessons = cur.detailed_lessons.filter((l) => ['p01', 'p02', 'p03'].includes(l.id));
    return JSON.stringify(cur);
  })();
  let staleServed = 0;
  const D = await newPage(browser, {
    routes: async (p) => {
      await p.route(/phonics-curriculum\.json/, async (route) => {
        if (staleServed === 0) {
          staleServed += 1;
          await route.fulfill({ status: 200, contentType: 'application/json', body: OLD });
        } else {
          await route.continue();
        }
      });
    },
  });
  await D.page.locator('#nav-phonics').click();
  await D.page.waitForTimeout(1200);
  await D.page.waitForSelector('.ph-course-card', { timeout: 8000 });
  snap = await cardSnapshot(D.page);
  check('首次响应为旧版三课 JSON 时确实被拦截到', staleServed === 1);
  assertSixCards('旧缓存场景自动重试后', snap);
  await D.page.screenshot({ path: OUT + '06_stale_cache_recovered.png', fullPage: false });
  await D.context.close();

  // ===== E. 课程 JSON 请求全部失败：不再空白，给出重试按钮；恢复后重试成功 =====
  console.log('\n--- E. 模拟课程 JSON 请求失败与重试 ---');
  let blockAll = true;
  const E = await newPage(browser, {
    routes: async (p) => {
      await p.route(/phonics-curriculum\.json/, async (route) => {
        if (blockAll) await route.abort('failed');
        else await route.continue();
      });
    },
  });
  await E.page.locator('#nav-phonics').click();
  await E.page.waitForTimeout(1800);
  const failState = await E.page.evaluate(() => ({
    cards: document.querySelectorAll('.ph-course-card').length,
    text: (document.querySelector('#ph-course-list')?.innerText || '').replace(/\s+/g, ' ').trim(),
    retry: !!document.querySelector('.ph-retry'),
    progress: (document.querySelector('#ph-progress')?.innerText || '').replace(/\s+/g, ' ').trim(),
  }));
  check(
    '加载失败时显示失败说明与重试按钮（不是空白页）',
    failState.cards === 0 && failState.retry && failState.text.includes('课程加载失败'),
    JSON.stringify(failState),
  );
  await E.page.screenshot({ path: OUT + '07_load_failed_retry_ui.png', fullPage: false });
  blockAll = false;
  await E.page.locator('.ph-retry').first().click();
  await E.page.waitForTimeout(800);
  await E.page.waitForSelector('.ph-course-card', { timeout: 8000 });
  assertSixCards('点击重试后', await cardSnapshot(E.page));
  await E.page.screenshot({ path: OUT + '08_after_retry_six_cards.png', fullPage: false });
  await E.context.close();

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY total=${results.length} pass=${results.length - failed.length} fail=${failed.length}`);
  if (failed.length) {
    for (const f of failed) console.log('FAILED:', f.name, '|', f.detail);
    process.exit(1);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
