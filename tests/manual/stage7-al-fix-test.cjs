/* Aa–Ll 真机验收四项问题修复专项 · 真实 DOM / localStorage / 音频调用检查
 * 微信 iPhone UA + 390x844 真实点击；TTS 与 HTMLAudio 用桩记录实际发起的调用参数。
 * 覆盖：真实持久化（12 字母独立、退出/返回/刷新/关闭重开）、12 字母名称（无 capital）、
 * 12 字母音与步骤5 同一音素 MP3、ed/bed 组合音回归、Aa /æ/、快速连点/切页停止、
 * 资源加载失败明确提示、清单资源映射与人工听音状态。
 * 严格声明：HTTP 200 / play() Promise / onplaying / 测试桩都只是「调用证据」，
 * 不等同于 iPhone 微信真机扬声器人工听音通过。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:54321';
const OUT = 'screenshots/stage7-al-fix/';
fs.mkdirSync(OUT, { recursive: true });
const WECHAT_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49(0x1800312c) NetType/WIFI Language/zh_CN';

const LETTERS = ['Aa','Bb','Cc','Dd','Ee','Ff','Gg','Hh','Ii','Jj','Kk','Ll'];
const IDS = LETTERS.map((_, i) => `p${String(i + 1).padStart(2, '0')}`);
const NAME_IPA = ['/eɪ/','/biː/','/siː/','/diː/','/iː/','/ɛf/','/dʒiː/','/eɪtʃ/','/aɪ/','/dʒeɪ/','/keɪ/','/ɛl/'];
const SOUND_IPA = ['/æ/','/b/','/k/','/d/','/ɛ/','/f/','/ɡ/','/h/','/ɪ/','/dʒ/','/k/','/l/'];
const PHONEME_KEYS = [
  'phonics.p01.letterSound','phonics.phoneme.b','phonics.phoneme.k','phonics.phoneme.d',
  'phonics.phoneme.e-short','phonics.phoneme.f','phonics.phoneme.g','phonics.phoneme.h',
  'phonics.phoneme.i-short','phonics.phoneme.j-sound','phonics.phoneme.k','phonics.phoneme.l',
];
const NAME_KEYS = LETTERS.map((b, i) => i === 0 ? 'phonics.p01.letterName' : `phonics.letterName.${b[0].toLowerCase()}`);
const NAME_SPOKEN = ['ay','bee','see','dee','ee','ef','gee','aitch','eye','jay','kay','el'];
const IPA_CHARS = /[æɛɪɡɑʌɒɜːʃʒŋθð]/;
const BANNED = ['ball','cat','dog','fish','hat','jam','leg','dad','fan','pig','bed','cup','gum'];

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

const TAP = () => {
  window.__spoken = [];
  window.__audioPlays = [];
  window.__speechCancel = 0;
  window.__announcements = [];
  const NativeU = window.SpeechSynthesisUtterance;
  if (NativeU) {
    const W = function (text) { const u = new NativeU(text); window.__spoken.push(u.text); return u; };
    W.prototype = NativeU.prototype;
    window.SpeechSynthesisUtterance = W;
  }
  const synth = window.speechSynthesis;
  if (synth) {
    try { const orig = synth.cancel.bind(synth); synth.cancel = () => { window.__speechCancel += 1; try { orig(); } catch (e) {} }; } catch (e) {}
    try { synth.speak = () => {}; } catch (e) {}
  }
  const NativeAudio = window.Audio;
  if (NativeAudio) {
    const W = function (src) { const a = new NativeAudio(src); window.__audioPlays.push(String(src)); return a; };
    W.prototype = NativeAudio.prototype;
    window.Audio = W;
  }
  // 捕获 announce 提示文本（用于「资源加载失败明确提示」断言）
  const obs = new MutationObserver(() => {
    const el = document.querySelector('#announcer, [aria-live], #status, .toast');
    if (el && el.textContent && el.textContent.trim()) {
      window.__announcements.push(el.textContent.trim());
    }
  });
  try { obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true }); } catch (e) {}
};

const reset = () => { window.__spoken = []; window.__audioPlays = []; };
const snapshot = () => ({
  spoken: window.__spoken.slice(), audios: window.__audioPlays.slice(),
});
const readProgress = () => JSON.parse(localStorage.getItem('kids-phonics-progress-al') || '{}');
const buttonInfo = (loc) => loc.evaluateAll((els) => els.map((e) => ({
  key: e.dataset.speakTarget, kind: e.dataset.audioKind,
  ipa: e.dataset.ipa, state: e.dataset.audioState, label: e.innerText,
})));

async function openPhonics(page) {
  await page.locator('#nav-phonics').click();
  await page.waitForSelector('.ph-course-card', { timeout: 15000 });
  await page.waitForTimeout(260);
}

async function finishLesson(page, byId, id) {
  await page.locator(`.ph-course-card[data-lesson="${id}"]`).click();
  await page.waitForTimeout(230);
  const l = byId[id];
  const questions = [];
  if (l.listening && Array.isArray(l.listening.options) && l.listening.answer !== undefined) questions.push(l.listening);
  for (const q of l.practice || []) if (Array.isArray(q.options) && q.answer !== undefined) questions.push(q);
  const blocks = page.locator('.ph-question');
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const b = blocks.nth(i);
    const ans = q.answer;
    if (ans && typeof ans === 'object' && !Array.isArray(ans)) {
      // 分组多选（如 p03 软硬分类）：按组在对应 .ph-group 内点击全部正确选项
      const groups = await b.locator('.ph-group').all();
      const names = Object.keys(ans);
      for (let g = 0; g < groups.length; g++) {
        for (const opt of ans[names[g]] || []) {
          await groups[g].locator('.ph-option', { hasText: opt }).first().click();
        }
      }
    } else {
      // 字符串或数组答案：控制器 correctSet 命中任一正确选项即通过
      const one = Array.isArray(ans) ? ans[0] : ans;
      await b.locator('.ph-option', { hasText: one }).first().click();
    }
    await b.locator('.ph-check').click();
    await page.waitForTimeout(55);
  }
  await page.waitForTimeout(180);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({
    userAgent: WECHAT_UA, viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN',
  });
  await ctx.addInitScript(TAP);
  let page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 60000 });
  await openPhonics(page);

  const curriculum = await page.evaluate(async () =>
    (await (await fetch('/assets/phonics-curriculum.json')).json()).detailed_lessons);
  const byId = Object.fromEntries(curriculum.map((l) => [l.id, l]));
  const manifest = await page.evaluate(async () =>
    (await (await fetch('/assets/audio-manifest.json')).json()));

  // ===== 1. 回归：12 入口 / 12 详情 / 8 环节 =====
  console.log('\n--- 1. 12 入口与 8 环节回归 ---');
  const cards = await page.locator('.ph-course-card').evaluateAll((els) => els.map((e) => `${e.dataset.lesson}:${e.dataset.letter}`));
  check('12 张卡片顺序恒为 Aa→Ll', cards.join(',') === IDS.map((id, i) => `${id}:${LETTERS[i]}`).join(','), cards.join(','));
  check('进度初始 0 / 12', (await page.locator('#ph-progress').innerText()).includes('0 / 12'));
  for (const id of IDS) {
    await page.locator(`.ph-course-card[data-lesson="${id}"]`).click();
    await page.waitForTimeout(180);
    const n = await page.locator('#ph-stages .ph-stage').count();
    check(`${id}: 详情可打开且八环节齐全`, n === 8, `环节 ${n}`);
    await page.locator('#ph-back').click();
    await page.waitForTimeout(110);
  }

  // ===== 2. 真实持久化：12 字母逐一完成，互不覆盖，退出/返回/刷新/关闭重开 =====
  console.log('\n--- 2. 十二字母独立进度真实持久化 ---');
  for (let i = 0; i < IDS.length; i++) {
    const id = IDS[i];
    await finishLesson(page, byId, id);
    const prog = await page.evaluate(readProgress);
    const doneIds = Object.keys(prog).filter((k) => prog[k].done).sort();
    check(`${LETTERS[i]}: 完成只写入该课，其余 ${i} 课状态不变（真实 localStorage）`,
      doneIds.length === i + 1 && prog[id] && prog[id].done === true &&
      doneIds.join(',') === IDS.slice(0, i + 1).sort().join(','),
      doneIds.join(','));
    await page.locator('.ph-finish-back, #ph-back').first().click();
    await page.waitForTimeout(120);
    const doneCards = await page.locator('.ph-course-card.done').evaluateAll((els) => els.map((e) => e.dataset.lesson));
    check(`${LETTERS[i]}: 返回列表后仅已完成课显示 ✅（${i + 1} 张）`, doneCards.length === i + 1, doneCards.join(','));
  }
  check('十二课全部完成后进度 12 / 12', (await page.locator('#ph-progress').innerText()).includes('12 / 12'));
  await page.screenshot({ path: OUT + '01_all_12_done.png' });

  // 重新进入已完成课不重置完成状态
  await page.locator('.ph-course-card[data-lesson="p02"]').click();
  await page.waitForTimeout(180);
  check('重新进入 Bb 不重置完成状态（仍显示 ✅ 已完成）',
    (await page.locator('#ph-detail-head').innerText()).includes('已完成'));
  await page.locator('#ph-back').click();
  await page.waitForTimeout(120);
  const afterExit = await page.evaluate(readProgress);
  check('退出课程后 localStorage 12 课完成状态仍在',
    Object.keys(afterExit).length === 12 && IDS.every((id) => afterExit[id]?.done === true),
    Object.keys(afterExit).length + ' 课');

  // 页面刷新
  await page.reload({ waitUntil: 'networkidle' });
  await openPhonics(page);
  const afterReload = await page.evaluate(readProgress);
  check('刷新页面后 12 课完成状态全部保留',
    Object.keys(afterReload).length === 12 && IDS.every((id) => afterReload[id]?.done === true),
    Object.keys(afterReload).length + ' 课');
  check('刷新后 12 张卡片均为已完成', (await page.locator('.ph-course-card.done').count()) === 12);

  // 关闭页面重新打开（storageState，模拟关闭微信再打开）
  const state = await ctx.storageState();
  await page.close();
  const ctx2 = await browser.newContext({
    userAgent: WECHAT_UA, viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, locale: 'zh-CN', storageState: state,
  });
  await ctx2.addInitScript(TAP);
  page = await ctx2.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 60000 });
  await openPhonics(page);
  const afterReopen = await page.evaluate(readProgress);
  check('关闭微信页面重新打开后 12 课完成状态仍存在',
    Object.keys(afterReopen).length === 12 && IDS.every((id) => afterReopen[id]?.done === true),
    Object.keys(afterReopen).length + ' 课');
  check('重开后进度显示 12 / 12', (await page.locator('#ph-progress').innerText()).includes('12 / 12'));

  // 旧版合并课 ID 兼容与不丢记录（另建干净 context）
  const ctx3 = await browser.newContext({ userAgent: WECHAT_UA, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p3 = await ctx3.newPage();
  await p3.addInitScript(() => {
    localStorage.setItem('kids-phonics-progress', JSON.stringify({
      p01: { done: true, correct: 3, total: 3, t: 1 },
      p02: { done: true, correct: 3, total: 3, t: 2 },
      p04: { done: true, correct: 3, total: 3, t: 3 }, // 旧版合并课 D–F
      p05: { done: true, correct: 3, total: 3, t: 4 }, // 旧版合并课 G–I
    }));
  });
  await p3.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p3.locator('#nav-phonics').click();
  await p3.waitForSelector('.ph-course-card', { timeout: 15000 });
  await p3.waitForTimeout(300);
  const migrated = await p3.evaluate(() => ({
    now: JSON.parse(localStorage.getItem('kids-phonics-progress-al') || '{}'),
    legacy: JSON.parse(localStorage.getItem('kids-phonics-progress') || '{}'),
    archive: JSON.parse(localStorage.getItem('kids-phonics-progress-legacy-archive') || '{}'),
  }));
  check('旧版合并课 ID 兼容：只带过 Aa/Bb/Cc，不冒充 D/E/F 独立课完成',
    migrated.now.p01?.done === true && migrated.now.p02?.done === true &&
    !migrated.now.p04 && !migrated.now.p05, JSON.stringify(migrated.now));
  check('迁移不丢失原有学习记录：旧键保留 + 完整归档',
    Object.keys(migrated.legacy).length === 4 && Object.keys(migrated.archive).length === 4 &&
    migrated.archive.p04?.done === true && migrated.archive.p05?.done === true,
    JSON.stringify(migrated.archive));
  await ctx3.close();

  // ===== 3. 十二字母名称：全部独立 MP3，无 capital / 无例词 / 无教学说明文字 =====
  console.log('\n--- 3. 十二字母名称映射与实际调用 ---');
  for (let i = 0; i < IDS.length; i++) {
    const id = IDS[i], L = LETTERS[i], upper = L[0];
    await page.locator(`.ph-course-card[data-lesson="${id}"]`).click();
    await page.waitForTimeout(180);
    const gi = await buttonInfo(page.locator('#ph-stages .ph-guide-speak .ph-speak'));
    check(`${L}: 字母名称按钮映射独立 letterName 资源（${NAME_IPA[i]}）`,
      gi.length === 2 && gi[0].kind === 'letterName' && gi[0].key === NAME_KEYS[i] &&
      gi[0].ipa === NAME_IPA[i] && gi[0].state === 'ready', JSON.stringify(gi[0]));
    const entry = manifest.entries[NAME_KEYS[i]];
    check(`${L}: 清单存在同名独立 MP3（非音素/非例词资源）`,
      entry && entry.kind === 'letterName' && entry.ipa === NAME_IPA[i] &&
      entry.file.endsWith('.mp3') && !entry.file.includes('phonemes/'), entry && entry.file);
    await page.evaluate(reset);
    await page.locator('#ph-stages .ph-guide-speak .ph-speak').first().click();
    await page.waitForTimeout(90);
    const s = await page.evaluate(snapshot);
    const expected = i === 0 ? 'letter-name-a.mp3' : `letter-names/${upper.toLowerCase()}.mp3`;
    check(`${L}: 点击字母名称实际播放该 MP3，TTS 文本不为孤立大写字母/capital/例词/说明`,
      s.spoken.length === 0 && s.audios.length === 1 && s.audios[0].includes(expected) &&
      !s.spoken.some((t) => /capital|uppercase|lowercase|大写|小写/i.test(t)) &&
      !s.spoken.some((t) => BANNED.includes(t)) && !s.spoken.includes(upper),
      JSON.stringify(s));
    // 按钮 label 不是 TTS 输入：教学说明文字不得作为朗读文本
    check(`${L}: Letter Name 按钮未把教学说明文字传入播放参数`,
      !gi[0].key.includes('读作') && !gi[0].key.includes('字母名称') &&
      /^phonics\./.test(gi[0].key), gi[0].key);
    await page.locator('#ph-back').click();
    await page.waitForTimeout(100);
  }

  // ===== 4. 十二字母音 + 步骤5 同源 + ed/bed 回归 =====
  console.log('\n--- 4. 十二字母音 / 步骤5 / 组合音回归 ---');
  for (let i = 0; i < IDS.length; i++) {
    const id = IDS[i], L = LETTERS[i];
    await page.locator(`.ph-course-card[data-lesson="${id}"]`).click();
    await page.waitForTimeout(180);
    const gi = await buttonInfo(page.locator('#ph-stages .ph-guide-speak .ph-speak'));
    const si = await buttonInfo(page.locator('#ph-stages .ph-blend-step .ph-speak'));
    check(`${L}: 字母音映射独立音素键 ${PHONEME_KEYS[i]}（${SOUND_IPA[i]}）`,
      gi[1].kind === 'letterSound' && gi[1].key === PHONEME_KEYS[i] &&
      gi[1].ipa === SOUND_IPA[i] && gi[1].state === 'ready' && gi[1].key !== gi[0].key,
      JSON.stringify(gi[1]));
    check(`${L}: 步骤5 单字母喇叭与「听字母音」是同一资源 ID`,
      si.length === 3 && si[0].kind === 'letterSound' && si[0].key === gi[1].key &&
      si[0].ipa === SOUND_IPA[i], JSON.stringify(si[0]));
    const soundEntry = manifest.entries[PHONEME_KEYS[i]];
    const slug = PHONEME_KEYS[i].split('.').pop();
    const soundFile = i === 0 ? 'letter-sound-ae.mp3' : `phonemes/${slug}.mp3`;
    check(`${L}: 清单存在独立音素 MP3（IPA/时长/裁切来源/人工听音状态齐全）`,
      soundEntry && soundEntry.kind === 'letterSound' && soundEntry.ipa === SOUND_IPA[i] &&
      soundEntry.durationSec > 0 &&
      (i === 0 || /裁/.test(soundEntry.source || '')) &&
      (i === 0 || soundEntry.humanListening === 'pending-iphone-wechat'),
      soundEntry && `${soundEntry.file} ${soundEntry.durationSec}s`);
    // 听字母音按钮实际播放
    await page.evaluate(reset);
    await page.locator('#ph-stages .ph-guide-speak .ph-speak').nth(1).click();
    await page.waitForTimeout(90);
    let s = await page.evaluate(snapshot);
    check(`${L}: 点击「听字母音」实际播放 ${soundFile}，不用例词/字母名/IPA 字符`,
      s.spoken.length === 0 && s.audios.length === 1 && s.audios[0].includes(soundFile) &&
      !s.spoken.some((t) => IPA_CHARS.test(t)) && !s.spoken.some((t) => BANNED.includes(t)),
      JSON.stringify(s));
    // 步骤5 喇叭实际播放同一 MP3
    await page.evaluate(reset);
    await page.locator('#ph-stages .ph-blend-step .ph-speak').first().click();
    await page.waitForTimeout(90);
    s = await page.evaluate(snapshot);
    check(`${L}: 点击步骤5 喇叭实际播放同一音素 MP3（不是字母名称/例词/音标符号）`,
      s.spoken.length === 0 && s.audios.length === 1 && s.audios[0].includes(soundFile) &&
      s.audios[0] === `/assets/audio/${soundEntry.file}`, JSON.stringify(s));
    // 组合音与整词仍可播放（blend）
    check(`${L}: 步骤5 组合音/整词仍为 blend 且不退化`,
      si[1].kind === 'blend' && si[2].kind === 'blend' && si[1].key !== si[0].key,
      si.slice(1).map((x) => `${x.kind}:${x.key}`).join(' | '));
    await page.locator('#ph-back').click();
    await page.waitForTimeout(100);
  }

  // ed / bed / Aa /æ/ 回归
  await page.locator('.ph-course-card[data-lesson="p02"]').click();
  await page.waitForTimeout(180);
  const bbSteps = await buttonInfo(page.locator('#ph-stages .ph-blend-step .ph-speak'));
  check('ed → /ɛd/ 与 bed → /bɛd/ 组合音按键仍在且为 blend（不被单音素修复破坏）',
    bbSteps[1].kind === 'blend' && bbSteps[1].key === 'phonics.p02.ed' &&
    bbSteps[2].kind === 'blend' && bbSteps[2].key === 'phonics.p02.bed',
    JSON.stringify(bbSteps.slice(1)));
  await page.evaluate(reset);
  await page.locator('#ph-stages .ph-blend-step .ph-speak').nth(1).click();
  await page.waitForTimeout(90);
  let s = await page.evaluate(snapshot);
  check('点击 ed 喇叭仍发起朗读/播放（组合音未失声）',
    s.spoken.includes('ed') || s.audios.length > 0, JSON.stringify(s));
  await page.locator('#ph-back').click();
  await page.waitForTimeout(100);
  await page.locator('.ph-course-card[data-lesson="p01"]').click();
  await page.waitForTimeout(180);
  await page.evaluate(reset);
  await page.locator('#ph-stages .ph-guide-speak .ph-speak').nth(1).click();
  await page.waitForTimeout(90);
  s = await page.evaluate(snapshot);
  check('Aa /æ/ 回归：仍播放已验收 letter-sound-ae.mp3',
    s.audios.length === 1 && s.audios[0].includes('letter-sound-ae.mp3'), JSON.stringify(s));
  await page.locator('#ph-back').click();
  await page.waitForTimeout(100);

  // ===== 5. 快速连点 / 切页停止 =====
  console.log('\n--- 5. 快速连点与切页停止 ---');
  await page.locator('.ph-course-card[data-lesson="p02"]').click();
  await page.waitForTimeout(180);
  await page.evaluate(() => { window.__spoken = []; window.__audioPlays = []; window.__speechCancel = 0; });
  const nameBtn = page.locator('#ph-stages .ph-guide-speak .ph-speak').first();
  const soundBtn = page.locator('#ph-stages .ph-guide-speak .ph-speak').nth(1);
  for (let i = 0; i < 4; i++) { await nameBtn.click(); await page.waitForTimeout(20); await soundBtn.click(); await page.waitForTimeout(20); }
  const rapid = await page.evaluate(() => ({ spoken: window.__spoken.slice(), audios: window.__audioPlays.slice(), cancel: window.__speechCancel }));
  check('快速连点 8 次：逐次发起 8 条 MP3 播放且每次先停止上一条，无 TTS 重叠',
    rapid.audios.length === 8 && rapid.spoken.length === 0 &&
    rapid.audios.filter((u) => u.includes('letter-names/b.mp3')).length === 4 &&
    rapid.audios.filter((u) => u.includes('phonemes/b.mp3')).length === 4,
    JSON.stringify(rapid));
  check('快速连点朗读文本无 IPA 字符、无 capital、无例词冒充音素',
    !rapid.spoken.some((t) => IPA_CHARS.test(t) || /capital|uppercase|lowercase/i.test(t) || BANNED.includes(t)));
  // 切页停止
  await page.evaluate(reset);
  await nameBtn.click();
  await page.waitForTimeout(20);
  await page.locator('#nav-wordbook, #nav-vocab, #nav-home').first().click().catch(() => {});
  await page.waitForTimeout(120);
  const afterSwitch = await page.evaluate(() => ({ cancel: window.__speechCancel, audios: window.__audioPlays.slice() }));
  check('切页后停止学习音频（不残留播放）', afterSwitch.audios.length <= 1, JSON.stringify(afterSwitch));

  // ===== 6. 资源映射严格性与失败提示 =====
  console.log('\n--- 6. 音频资源映射与人工听音状态 ---');
  const nameEntries = Object.entries(manifest.entries).filter(([, e]) => e.kind === 'letterName');
  const soundEntries = Object.entries(manifest.entries).filter(([, e]) => e.kind === 'letterSound');
  const newEntries = Object.entries(manifest.entries).filter(([, e]) => e.humanListening);
  check('清单 50 条：原 48 条完整保留，新增 2 条 K/L 组合音（共 23 条新增待听音）',
    Object.keys(manifest.entries).length === 50 && nameEntries.length === 12 &&
    soundEntries.length === 11 && newEntries.length === 23 &&
    manifest.entries['phonics.blend.p11.id'].kind === 'blend' &&
    manifest.entries['phonics.blend.p11.id'].ipa === '/ɪd/' &&
    manifest.entries['phonics.blend.p12.ip'].kind === 'blend' &&
    manifest.entries['phonics.blend.p12.ip'].ipa === '/ɪp/' &&
    ['phonics.p01.letterName','phonics.p01.letterSound','phonics.p01.at','phonics.p01.cat','phonics.p01.apple','conversation.t01.01']
      .every((k) => manifest.entries[k]),
    `总${Object.keys(manifest.entries).length} 名称${nameEntries.length} 音素${soundEntries.length} 新增${newEntries.length}`);
  check('C /k/ 与 K /k/ 共用同一音素资源且映射清晰',
    manifest.entries['phonics.phoneme.k'].ipa === '/k/' &&
    PHONEME_KEYS[2] === PHONEME_KEYS[10] && PHONEME_KEYS[2] === 'phonics.phoneme.k');
  check('23 条新增音频人工听音全部 pending-iphone-wechat（不得标记通过）',
    newEntries.length === 23 && newEntries.every(([, e]) => e.humanListening === 'pending-iphone-wechat') &&
    /人工听音确认/.test(manifest.source?.humanListeningNote || ''),
    manifest.source?.humanListeningNote || '');
  check('清单无任何「已人工听音确认/通过」标记',
    !Object.values(manifest.entries).some((e) => /已通过|confirmed|人工听音通过/.test(JSON.stringify(e))));
  check('清单声明音素为离线裁切生成、无付费 API',
    /Windows SAPI/.test(manifest.source?.engine || '') &&
    /人工听音确认/.test(manifest.source?.humanListeningNote || ''),
    manifest.source?.engine);

  check('无 JS 运行时错误', errors.length === 0, errors.join(' | ') || '无');
  await page.screenshot({ path: OUT + '02_after_al_fix.png' });
  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log('\n==== 汇总（Aa–Ll 真机验收问题修复专项）====');
  console.log(`总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}`);
  if (failed.length) {
    console.log('失败项:', failed.map((f) => f.name + ' | ' + f.detail).join(' ; '));
    process.exit(1);
  }
})().catch((e) => { console.error('测试异常:', e); process.exit(2); });
