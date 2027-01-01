/* A–L 十二个独立字母课 · 课程结构 + 发音规范专项
 * 微信内置浏览器 UA（iPhone）+ 390x844 真实点击。
 * 重点：检查「实际音频资源映射与调用参数」（data-speak-target / data-audio-kind /
 * data-ipa / data-audio-state、HTMLAudio 播放的 URL、SpeechSynthesisUtterance 文本），
 * 而不是只检查界面上显示的音标文字。
 * 本批修复后：A–L 全部 12 个字母名称与 10 个独立音素均有登记 MP3，
 * 字母名称不再走 TTS（消除 capital），步骤5 与「听字母音」共用同一音素资源。
 * 资源已登记 ≠ 人工听音通过：humanListening 仍为 pending-iphone-wechat。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:54321';
const OUT = 'screenshots/stage6-phonics-a-l/';
fs.mkdirSync(OUT, { recursive: true });
const WECHAT_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';

const LETTERS = ['Aa', 'Bb', 'Cc', 'Dd', 'Ee', 'Ff', 'Gg', 'Hh', 'Ii', 'Jj', 'Kk', 'Ll'];
const NAME_IPA = ['/eɪ/', '/biː/', '/siː/', '/diː/', '/iː/', '/ɛf/', '/dʒiː/', '/eɪtʃ/', '/aɪ/', '/dʒeɪ/', '/keɪ/', '/ɛl/'];
const SOUND_IPA = ['/æ/', '/b/', '/k/', '/d/', '/ɛ/', '/f/', '/ɡ/', '/h/', '/ɪ/', '/dʒ/', '/k/', '/l/'];
const PHONEME_KEYS = [
  'phonics.p01.letterSound', 'phonics.phoneme.b', 'phonics.phoneme.k', 'phonics.phoneme.d',
  'phonics.phoneme.e-short', 'phonics.phoneme.f', 'phonics.phoneme.g', 'phonics.phoneme.h',
  'phonics.phoneme.i-short', 'phonics.phoneme.j-sound', 'phonics.phoneme.k', 'phonics.phoneme.l',
];
const NAME_KEYS = LETTERS.map((b, i) => i === 0 ? 'phonics.p01.letterName' : `phonics.letterName.${b[0].toLowerCase()}`);
const IDS = LETTERS.map((_, i) => `p${String(i + 1).padStart(2, '0')}`);
const IPA_CHARS = /[æɛɪɡɑʌɒɜːʃʒŋθð]/;

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

const TAP = () => {
  window.__spoken = [];
  window.__speechCancel = 0;
  window.__audioPlays = [];
  const NativeU = window.SpeechSynthesisUtterance;
  if (NativeU) {
    const W = function (text) {
      const u = new NativeU(text);
      window.__spoken.push(u.text);
      return u;
    };
    W.prototype = NativeU.prototype;
    window.SpeechSynthesisUtterance = W;
  }
  const synth = window.speechSynthesis;
  if (synth) {
    try {
      const orig = synth.cancel.bind(synth);
      synth.cancel = () => { window.__speechCancel += 1; try { orig(); } catch (e) {} };
    } catch (e) {}
    try { synth.speak = () => {}; } catch (e) {}
  }
  const NativeAudio = window.Audio;
  if (NativeAudio) {
    const W = function (src) {
      const a = new NativeAudio(src);
      window.__audioPlays.push(String(src));
      return a;
    };
    W.prototype = NativeAudio.prototype;
    window.Audio = W;
  }
};

const reset = () => { window.__spoken = []; window.__audioPlays = []; };
const spoken = () => window.__spoken.slice();
const audioPlays = () => window.__audioPlays.slice();

function buttonInfo(locator) {
  return locator.evaluateAll((els) => els.map((e) => ({
    key: e.dataset.speakTarget,
    kind: e.dataset.audioKind,
    ipa: e.dataset.ipa,
    state: e.dataset.audioState,
    label: e.innerText,
  })));
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
    isMobile: true, hasTouch: true, userAgent: WECHAT_UA, locale: 'zh-CN',
  });
  await ctx.addInitScript(TAP);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const data = await page.evaluate(async () => (await fetch('/assets/phonics-curriculum.json')).json());
  const byId = Object.fromEntries(data.detailed_lessons.map((l) => [l.id, l]));
  const manifest = await page.evaluate(async () => (await fetch('/assets/audio-manifest.json')).json());

  await page.locator('#nav-phonics').click();
  await page.waitForSelector('.ph-course-card', { timeout: 10000 });
  await page.waitForTimeout(350);

  // ===== 1 / 2. 十二个课程入口顺序正确且相互独立 =====
  console.log('\n--- 1/2. 课程入口顺序与独立性 ---');
  const cards = await page.locator('.ph-course-card').evaluateAll((els) => els.map((e) => ({
    id: e.dataset.lesson, letter: e.dataset.letter,
    badge: e.querySelector('.ph-course-letter')?.textContent || '',
    name: e.querySelector('.ph-course-name')?.textContent || '',
    state: e.querySelector('.ph-course-state')?.textContent || '',
    h: Math.round(e.getBoundingClientRect().height),
    visible: getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility === 'visible',
  })));
  check('课程列表恰好 12 张卡片', cards.length === 12, `实际 ${cards.length}`);
  check('顺序恒为 A→L（p01–p12 / Aa–Ll）',
    cards.map((c) => c.id).join(',') === IDS.join(',') &&
    cards.map((c) => c.badge).join(',') === LETTERS.join(','),
    cards.map((c) => `${c.id}:${c.badge}`).join(','));
  check('十二个入口各自独立（ID/徽章/名称唯一且可点可见）',
    new Set(cards.map((c) => c.id)).size === 12 &&
    new Set(cards.map((c) => c.badge)).size === 12 &&
    new Set(cards.map((c) => c.name)).size === 12 &&
    cards.every((c) => c.h >= 60 && c.visible && /未完成|已完成/.test(c.state)),
    cards.map((c) => c.name).join(' / '));
  check('进度显示 0 / 12 课', (await page.locator('#ph-progress').innerText()).includes('0 / 12'));
  check('默认儿童界面无音频诊断面板', (await page.locator('#audio-diagnostics').count()) === 0);
  await page.screenshot({ path: OUT + '01_a_l_course_list.png' });

  // ===== 3 / 5 / 6 / 7 / 8. 逐课：详情、8 环节、四类音频映射与调用参数 =====
  console.log('\n--- 3/5/6/7/8. 逐课详情与真实音频映射 ---');
  for (let i = 0; i < 12; i++) {
    const id = IDS[i];
    const L = LETTERS[i];
    await page.locator(`.ph-course-card[data-lesson="${id}"]`).click();
    await page.waitForTimeout(220);
    const detail = await page.evaluate(() => ({
      title: document.querySelector('.ph-detail-title')?.innerText.replace(/\s+/g, ' ').trim() || '',
      stages: document.querySelectorAll('#ph-stages .ph-stage').length,
      homeHidden: document.querySelector('#ph-home')?.hidden,
      detailHidden: document.querySelector('#ph-detail')?.hidden,
    }));
    check(`${L}: 打开独立详情且 8 个教学环节齐全`,
      detail.homeHidden === true && detail.detailHidden === false && detail.stages === 8 &&
      detail.title.includes(byId[id].titleZh),
      `${detail.title} / 环节 ${detail.stages}`);

    // 发音指导：恰好两个独立教学功能
    const guide = page.locator('#ph-stages .ph-guide-speak .ph-speak');
    const gi = await buttonInfo(guide);
    check(`${L}: 发音指导恰好 2 个按钮（听字母名称 / 听字母音）`,
      gi.length === 2 && gi[0].label.includes('听字母名称') && gi[1].label.includes('听字母音'),
      gi.map((x) => x.label).join(' / '));
    check(`${L}: Letter Name 映射与调用参数正确（${NAME_IPA[i]}）`,
      gi[0].kind === 'letterName' && gi[0].key === NAME_KEYS[i] && gi[0].ipa === NAME_IPA[i] &&
      gi[0].state === 'ready', JSON.stringify(gi[0]));
    check(`${L}: Letter Sound 映射为独立音素键（${SOUND_IPA[i]}），不是例词/名称键`,
      gi[1].kind === 'letterSound' && gi[1].key === PHONEME_KEYS[i] &&
      gi[1].ipa === SOUND_IPA[i] && gi[1].key !== NAME_KEYS[i] &&
      gi[1].state === 'ready', JSON.stringify(gi[1]));

    // 字母名称：只读单个字母名（大写/小写名称相同），不加 capital、不加例词
    await page.evaluate(reset);
    await guide.nth(0).click();
    await page.waitForTimeout(100);
    let sp = await page.evaluate(spoken), au = await page.evaluate(audioPlays);
    const upper = L[0];
    const nameFile = i === 0 ? 'letter-name-a.mp3' : `letter-names/${upper.toLowerCase()}.mp3`;
    check(`${L}: 字母名称播放独立 MP3，绝不调用 TTS（无 capital）`,
      au.some((u) => u.includes(nameFile)) && sp.length === 0 &&
      !sp.some((t) => /capital|uppercase|lowercase/i.test(t)), JSON.stringify({ au, sp }));

    // 字母音：全部播放独立音素 MP3，绝不用例词/字母名/IPA 字符兜底
    await page.evaluate(reset);
    await guide.nth(1).click();
    await page.waitForTimeout(120);
    sp = await page.evaluate(spoken); au = await page.evaluate(audioPlays);
    const soundFile = i === 0 ? 'letter-sound-ae.mp3' : `phonemes/${PHONEME_KEYS[i].split('.').pop()}.mp3`;
    const banned = ['ball', 'cat', 'dog', 'fish', 'hat', 'jam', 'leg', 'dad', 'fan', 'pig', upper];
    check(`${L}: 字母音 ${SOUND_IPA[i]} 实际播放独立音素 MP3，不用例词/字母名/IPA 字符`,
      sp.length === 0 && au.length === 1 && au[0].includes(soundFile) &&
      !banned.some((w) => sp.includes(w)), JSON.stringify({ sp, au, state: gi[1].state }));

    // 例词：word 映射与调用参数
    const exBtns = page.locator('#ph-stages .ph-example .ph-speak');
    const ei = await buttonInfo(exBtns);
    check(`${L}: Example Word 音频映射为 word 类且键为 phonics.${id}.<word>`,
      ei.length === byId[id].examples.length &&
      ei.every((x, n) => x.kind === 'word' && x.key === `phonics.${id}.${byId[id].examples[n].word}`),
      ei.map((x) => x.key).join(','));
    if (i === 0) {
      await page.evaluate(reset);
      await exBtns.first().click();
      await page.waitForTimeout(100);
      au = await page.evaluate(audioPlays); sp = await page.evaluate(spoken);
      check(`${L}: apple 例词沿用已验收 MP3，不走 TTS`,
        au.some((u) => u.includes('apple.mp3')) && sp.length === 0, JSON.stringify({ au, sp }));
    }

    // 步骤5：单字母步骤喇叭指向同一音素，不是例词
    const stepBtns = page.locator('#ph-stages .ph-blend-step .ph-speak');
    const si = await buttonInfo(stepBtns);
    check(`${L}: 步骤5 第一步音标 ${SOUND_IPA[i]} 的喇叭映射为 letterSound 音素键`,
      si.length === 3 && si[0].kind === 'letterSound' && si[0].ipa === SOUND_IPA[i] &&
      si[0].key === PHONEME_KEYS[i] && si[1].kind === 'blend' && si[2].kind === 'blend',
      si.map((x) => `${x.kind}:${x.key}:${x.ipa}`).join(' | '));
    await page.evaluate(reset);
    await stepBtns.first().click();
    await page.waitForTimeout(100);
    sp = await page.evaluate(spoken); au = await page.evaluate(audioPlays);
    check(`${L}: 步骤5 喇叭实际播放与「听字母音」相同的音素 MP3，不播放例词/音标符号`,
      sp.length === 0 && au.length === 1 && au[0].includes(soundFile) &&
      !sp.some((t) => IPA_CHARS.test(t)) && au[0].includes('/assets/audio/'),
      JSON.stringify({ sp, au, soundFile }));

    // 9. 快速连续点击：每次先停止上一条，不发生音频重叠
    await page.evaluate(() => { window.__spoken = []; window.__audioPlays = []; window.__speechCancel = 0; });
    await guide.nth(0).click();
    await page.waitForTimeout(25);
    await exBtns.first().click();
    await page.waitForTimeout(25);
    await guide.nth(0).click();
    await page.waitForTimeout(60);
    const rapid = await page.evaluate(() => ({
      spoken: window.__spoken.slice(), cancel: window.__speechCancel,
      audios: window.__audioPlays.slice(),
    }));
    // 字母名称 2 次均走 MP3（逐次停止），例词 1 次走 word/TTS；
    // 不出现 capital、不把 IPA 字符交给 TTS、不用例词冒充音素、无多段 TTS 重叠。
    const rapidNameAu = rapid.audios.filter((u) => u.includes(nameFile));
    check(`${L}: 快速连点逐次停止，字母名称走 MP3/例词走 word，无 capital/IPA 朗读/重叠`,
      rapidNameAu.length === 2 &&
      (i === 0
        ? rapid.audios.length === 3 && rapid.spoken.length === 0 && rapid.audios.some((u) => u.includes('apple.mp3'))
        : rapid.audios.length === 2 && rapid.cancel >= 1 && rapid.spoken.length <= 1) &&
      !rapid.spoken.some((t) => IPA_CHARS.test(t) || /capital|uppercase|lowercase/i.test(t)),
      JSON.stringify(rapid));

    if (i === 3) await page.screenshot({ path: OUT + '02_p04_dd_detail.png' });

    // 10. 返回课程列表后顺序与状态正常
    await page.locator('#ph-back').click();
    await page.waitForTimeout(160);
    const backIds = await page.locator('.ph-course-card').evaluateAll((els) => els.map((e) => e.dataset.lesson));
    check(`${L}: 返回课程列表后 12 张卡片顺序仍为 A→L`, backIds.join(',') === IDS.join(','));
  }

  // ===== 4. 每个字母独立学习进度 =====
  console.log('\n--- 4. 独立学习进度 ---');
  await page.locator('.ph-course-card[data-lesson="p07"]').click();
  await page.waitForTimeout(220);
  const qa = [];
  const l7 = byId.p07;
  qa.push(l7.listening.answer);
  for (const q of l7.practice) if (q.options && q.answer !== undefined) qa.push(q.answer);
  const blocks = page.locator('.ph-question');
  for (let i = 0; i < qa.length; i++) {
    const b = blocks.nth(i);
    const a = qa[i];
    const choices = Array.isArray(a) ? a : [a];
    for (const c of choices) await b.locator('.ph-option', { hasText: c }).first().click();
    await b.locator('.ph-check').click();
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(180);
  check('Gg 完成后出现奖励卡', await page.locator('.ph-finish-card').isVisible());
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-phonics-progress-al') || '{}'));
  check('进度按字母独立写入 localStorage（仅 p07 done）',
    prog.p07 && prog.p07.done === true && Object.keys(prog).length === 1, JSON.stringify(prog));
  await page.locator('.ph-finish-back').click();
  await page.waitForTimeout(180);
  const doneCards = await page.locator('.ph-course-card.done').evaluateAll((els) => els.map((e) => e.dataset.lesson));
  check('返回列表后仅 Gg 显示已完成，其余 11 课保持未完成',
    doneCards.length === 1 && doneCards[0] === 'p07', doneCards.join(','));
  check('进度显示 1 / 12', (await page.locator('#ph-progress').innerText()).includes('1 / 12'));

  // ===== 11. 刷新后课程数据与状态正常 =====
  console.log('\n--- 11. 刷新 ---');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  await page.locator('#nav-phonics').click();
  await page.waitForSelector('.ph-course-card', { timeout: 10000 });
  await page.waitForTimeout(300);
  const afterReload = await page.locator('.ph-course-card').evaluateAll((els) => els.map((e) => `${e.dataset.lesson}:${e.querySelector('.ph-course-letter').textContent}`));
  check('刷新后仍为 12 张卡片且顺序 A→L', afterReload.join(',') === IDS.map((id, i) => `${id}:${LETTERS[i]}`).join(','));
  check('刷新后 Gg 完成状态保留', (await page.locator('.ph-course-card.done').count()) === 1);
  await page.screenshot({ path: OUT + '03_after_reload_12_cards.png' });

  // ===== 12. p01–p03 原有内容及音频回归 =====
  console.log('\n--- 12. p01–p03 回归 ---');
  check('课程 JSON 中 p01–p03 标题与 110c0e7 基线一致',
    byId.p01.titleZh === '字母 A a：短音 /æ/' && byId.p02.titleZh === '字母 B b：音 /b/' &&
    byId.p03.titleZh === '字母 C c：硬音 /k/ 与软音 /s/');
  await page.locator('.ph-course-card[data-lesson="p03"]').click();
  await page.waitForTimeout(220);
  const cText = await page.locator('#ph-stages').innerText();
  check('Cc 硬音 /k/ 与软音 /s/ 规则仍在（不宣称 c 永远只发 /k/）',
    cText.includes('硬音 /k/') && cText.includes('软音 /s/') && cText.includes('a、o、u') && cText.includes('e、i、y'));
  const c3 = await buttonInfo(page.locator('#ph-stages .ph-guide-speak .ph-speak'));
  check('Cc 字母名称 /siː/ 与字母音 /k/ 仍严格分开',
    c3.length === 2 && c3[0].kind === 'letterName' && c3[0].ipa === '/siː/' &&
    c3[1].kind === 'letterSound' && c3[1].ipa === '/k/', JSON.stringify(c3));
  await page.locator('#ph-back').click();
  await page.waitForTimeout(150);
  await page.locator('.ph-course-card[data-lesson="p01"]').click();
  await page.waitForTimeout(220);
  const a1 = await buttonInfo(page.locator('#ph-stages .ph-guide-speak .ph-speak'));
  check('Aa 字母名称/字母音仍绑定原 2 个已验收 MP3 键',
    a1[0].key === 'phonics.p01.letterName' && a1[1].key === 'phonics.p01.letterSound',
    JSON.stringify(a1));
  const aEx = await buttonInfo(page.locator('#ph-stages .ph-example .ph-speak'));
  check('Aa 四个例词 MP3 键全部保留',
    ['apple', 'ant', 'cat', 'map'].every((w) => manifest.entries[`phonics.p01.${w}`]) &&
    aEx.every((x) => x.kind === 'word'), aEx.map((x) => x.key).join(','));

  // 音频资源来源与人工试听确认情况：原 27 条 + 21 条 A–L 新增 + 2 条 K/L 组合音，人工听音仍待真机确认
  const nameEntries = Object.entries(manifest.entries).filter(([, e]) => e.kind === 'letterName');
  const soundEntries = Object.entries(manifest.entries).filter(([, e]) => e.kind === 'letterSound');
  const newEntries = Object.entries(manifest.entries).filter(([, e]) => e.humanListening);
  check('音频清单 50 条：原 48 条完整保留，新增 2 条 K/L 组合音（共 23 条新增待听音）',
    Object.keys(manifest.entries).length === 50 &&
    manifest.entries['phonics.p01.letterSound'].kind === 'letterSound' &&
    manifest.entries['phonics.p01.letterSound'].ipa === '/æ/' &&
    manifest.entries['phonics.p01.letterName'].file === 'phonics/p01/letter-name-a.mp3' &&
    nameEntries.length === 12 && soundEntries.length === 11 && newEntries.length === 23 &&
    manifest.entries['phonics.blend.p11.id'].kind === 'blend' &&
    manifest.entries['phonics.blend.p11.id'].ipa === '/ɪd/' &&
    manifest.entries['phonics.blend.p12.ip'].kind === 'blend' &&
    manifest.entries['phonics.blend.p12.ip'].ipa === '/ɪp/',
    `总${Object.keys(manifest.entries).length} 名称${nameEntries.length} 音素${soundEntries.length} 新增${newEntries.length}`);
  check('10 个独立音素各有专属资源 ID、IPA、裁切来源与时长，C/K 共用 /k/',
    PHONEME_KEYS.slice(1).every((k) => {
      const e = manifest.entries[k];
      return e && e.kind === 'letterSound' && e.ipa && e.file.startsWith('phonics/phonemes/') &&
        e.durationSec > 0 && /裁/.test(e.source || '');
    }) && new Set(PHONEME_KEYS.slice(1)).size === 10 &&
    manifest.entries['phonics.phoneme.k'].ipa === '/k/',
    PHONEME_KEYS.slice(1).join(','));
  // 严格区分「资源已登记可播放」与「人工听音确认通过」
  check('23 条新增音频人工听音状态全部为 pending-iphone-wechat（不得标记通过）',
    newEntries.length === 23 && newEntries.every(([, e]) => e.humanListening === 'pending-iphone-wechat') &&
    /人工听音确认/.test(manifest.source?.humanListeningNote || ''),
    manifest.source?.humanListeningNote || '');

  check('无 JS 运行时错误', errors.length === 0, errors.join(' | ') || '无');
  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log('\n==== 汇总（A–L 十二字母专项）====');
  console.log(`总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}`);
  if (failed.length) {
    console.log('失败项:', failed.map((f) => f.name + ' | ' + f.detail).join(' ; '));
    process.exit(1);
  }
})().catch((e) => { console.error('测试异常:', e); process.exit(2); });
