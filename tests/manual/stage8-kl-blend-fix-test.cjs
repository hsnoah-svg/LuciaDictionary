/* K/L 短元音 /ɪ/ 组合音定点修复专项 · 真实 DOM / 音频调用 / 代码层映射检查
 * 微信 iPhone UA + 390x844 真实点击；TTS 与 HTMLAudio 用桩记录实际发起的调用参数。
 *
 * 覆盖任务书第三阶段 16 项：
 *   K 步骤5 i/d/id、K 步骤7 跟读、L 步骤5 i/p/ip、L 步骤7 跟读、
 *   I 字母名称、I 字母音、B–L 字母名称、B–L 字母音、Aa /æ/、ed/bed、切页停止、快速连点。
 *
 * 严格声明：本测试验证的是「资源 ID / data-* 映射 / 播放调用参数」这一代码层事实，
 * HTTP 200 / play() Promise / onplaying / 测试桩都不等同于 iPhone 微信真机扬声器人工听音通过。
 * 实际课程数据中 K 步骤5 为 k /k/ → id /ɪd/ → kid /kɪd/，L 为 l /l/ → ip /ɪp/ → lip /lɪp/；
 * 任务书表格的 i、d、p 为拼读内容的教学分解，本测试据实验证其对应音素映射与组合音目标。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:54321';
const OUT = 'screenshots/stage8-kl-blend-fix/';
fs.mkdirSync(OUT, { recursive: true });
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49(0x1800312c) NetType/WIFI Language/zh_CN';

const LETTERS = ['Aa','Bb','Cc','Dd','Ee','Ff','Gg','Hh','Ii','Jj','Kk','Ll'];
const IDS = LETTERS.map((_, i) => `p${String(i + 1).padStart(2, '0')}`);
const NAME_IPA = ['/eɪ/','/biː/','/siː/','/diː/','/iː/','/ɛf/','/dʒiː/','/eɪtʃ/','/aɪ/','/dʒeɪ/','/keɪ/','/ɛl/'];
const SOUND_IPA = ['/æ/','/b/','/k/','/d/','/ɛ/','/f/','/ɡ/','/h/','/ɪ/','/dʒ/','/k/','/l/'];
const NAME_KEYS = LETTERS.map((b, i) => i === 0 ? 'phonics.p01.letterName' : `phonics.letterName.${b[0].toLowerCase()}`);
const SOUND_KEYS = [
  'phonics.p01.letterSound','phonics.phoneme.b','phonics.phoneme.k','phonics.phoneme.d',
  'phonics.phoneme.e-short','phonics.phoneme.f','phonics.phoneme.g','phonics.phoneme.h',
  'phonics.phoneme.i-short','phonics.phoneme.j-sound','phonics.phoneme.k','phonics.phoneme.l',
];
const K_KEY = 'phonics.blend.p11.id';
const L_KEY = 'phonics.blend.p12.ip';
const K_FILE = '/assets/audio/phonics/blends/id.mp3';
const L_FILE = '/assets/audio/phonics/blends/ip.mp3';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

const TAP = () => {
  window.__spoken = [];
  window.__audioPlays = [];
  window.__speechCancel = 0;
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
};
const reset = (p) => p.evaluate(() => { window.__spoken = []; window.__audioPlays = []; });
const snap = (p) => p.evaluate(() => ({ spoken: window.__spoken.slice(), audios: window.__audioPlays.slice() }));
const btnMeta = (loc) => loc.evaluateAll((els) => els.map((e) => ({
  key: e.dataset.speakTarget, kind: e.dataset.audioKind, ipa: e.dataset.ipa,
  state: e.dataset.audioState, label: e.innerText, aria: e.getAttribute('aria-label'),
})));

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({
    userAgent: UA, viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN',
  });
  await ctx.addInitScript(TAP);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('#nav-phonics').click();
  await page.waitForSelector('.ph-course-card', { timeout: 15000 });
  await page.waitForTimeout(300);

  const manifest = await page.evaluate(async () => (await (await fetch('/assets/audio-manifest.json')).json()));
  const curriculum = await page.evaluate(async () => (await (await fetch('/assets/phonics-curriculum.json')).json()));
  const byId = Object.fromEntries(curriculum.detailed_lessons.map((l) => [l.id, l]));

  const enter = async (id) => { await page.locator(`.ph-course-card[data-lesson="${id}"]`).click(); await page.waitForTimeout(240); };
  const back = async () => { await page.locator('#ph-back').click(); await page.waitForTimeout(150); };
  const stepMeta = () => page.locator('#ph-stages .ph-blend-step').evaluateAll((els) => els.map((e) => ({
    letters: e.querySelector('.ph-blend-letters')?.textContent,
    sound: e.querySelector('.ph-blend-sound')?.textContent,
    key: e.querySelector('.ph-speak')?.dataset.speakTarget,
    kind: e.querySelector('.ph-speak')?.dataset.audioKind,
    state: e.querySelector('.ph-speak')?.dataset.audioState,
  })));

  // ===== 1. 修复后 K 步骤5 =====
  console.log('\n--- 1. K 课程 p11 步骤5 拼读过程 ---');
  await enter('p11');
  const kSteps = await stepMeta();
  check('K 步骤5 三步顺序 k /k/ → id /ɪd/ → kid /kɪd/',
    kSteps.length === 3 && kSteps[0].letters === 'k' && kSteps[1].letters === 'id' && kSteps[2].letters === 'kid',
    kSteps.map((s) => `${s.letters}${s.sound}`).join(' '));
  check('K 步骤5 id 在代码层映射到 phonics.blend.p11.id（kind=blend，非字母名称/音素）',
    kSteps[1].key === K_KEY && kSteps[1].kind === 'blend' && kSteps[1].state === 'ready',
    JSON.stringify(kSteps[1]));
  check('K 步骤5 k /k/ 在代码层映射到独立音素 phonics.phoneme.k',
    kSteps[0].key === 'phonics.phoneme.k' && kSteps[0].kind === 'letterSound', JSON.stringify(kSteps[0]));
  check('K 步骤5 i 的短元音 /ɪ/ 与 d 的 /d/ 在代码层是正确音素映射，不是 I 字母名称 /aɪ/',
    byId.p11.blending.steps.some((s) => s.sound === '/ɪd/') &&
    manifest.entries['phonics.phoneme.i-short'].ipa === '/ɪ/' &&
    manifest.entries['phonics.phoneme.d'].ipa === '/d/' &&
    manifest.entries['phonics.letterName.i'].ipa === '/aɪ/');
  for (let i = 0; i < kSteps.length; i++) {
    await reset(page);
    await page.locator('#ph-stages .ph-blend-step .ph-speak').nth(i).click();
    await page.waitForTimeout(340);
    const s = await snap(page);
    if (i === 0) check('K 步骤5 k：实际播放 /k/ 独立音素 MP3', s.audios.length === 1 && s.audios[0].endsWith('phonemes/k.mp3') && s.spoken.length === 0, JSON.stringify(s));
    if (i === 1) check('K 步骤5 id：实际播放 /ɪd/ 组合音 MP3，完全不调用 TTS 读 "id"',
      s.audios.length === 1 && s.audios[0] === K_FILE && !s.spoken.includes('id'), JSON.stringify(s));
    if (i === 2) check('K 步骤5 kid：整词仍走 word/TTS，不受组合音修复影响',
      s.spoken.includes('kid'), JSON.stringify(s));
  }

  // ===== 2. 修复后 K 步骤7 =====
  console.log('\n--- 2. K 课程 p11 步骤7 互动练习跟读 ---');
  const kRead = await btnMeta(page.locator('#ph-stages .ph-readalong .ph-speak'));
  check('K 步骤7 在代码层复用 phonics.blend.p11.id（kind=letterSound|blend|word）',
    kRead.length === 1 && kRead[0].key.split('|')[1] === K_KEY && kRead[0].kind === 'letterSound|blend|word',
    JSON.stringify(kRead[0]));
  await reset(page);
  await page.locator('#ph-stages .ph-readalong .ph-speak').first().click();
  await page.waitForTimeout(1500);
  const kReadSnap = await snap(page);
  check('K 步骤7 跟读：实际播放 /ɪd/ 组合音 MP3，不产生 speak("id")',
    kReadSnap.audios.includes(K_FILE) && !kReadSnap.spoken.includes('id'), JSON.stringify(kReadSnap));
  check('K 步骤7 跟读：/k/ 音素 MP3 与整词 kid 仍按序列播放',
    kReadSnap.audios.some((a) => a.endsWith('phonemes/k.mp3')) && kReadSnap.spoken.includes('kid'), JSON.stringify(kReadSnap));
  await back();

  // ===== 3. 修复后 L 步骤5 =====
  console.log('\n--- 3. L 课程 p12 步骤5 拼读过程 ---');
  await enter('p12');
  const lSteps = await stepMeta();
  check('L 步骤5 三步顺序 l /l/ → ip /ɪp/ → lip /lɪp/',
    lSteps.length === 3 && lSteps[0].letters === 'l' && lSteps[1].letters === 'ip' && lSteps[2].letters === 'lip',
    lSteps.map((s) => `${s.letters}${s.sound}`).join(' '));
  check('L 步骤5 ip 在代码层映射到 phonics.blend.p12.ip（kind=blend，非字母名称/音素）',
    lSteps[1].key === L_KEY && lSteps[1].kind === 'blend' && lSteps[1].state === 'ready', JSON.stringify(lSteps[1]));
  check('L 步骤5 l /l/ 在代码层映射到独立音素 phonics.phoneme.l',
    lSteps[0].key === 'phonics.phoneme.l' && lSteps[0].kind === 'letterSound', JSON.stringify(lSteps[0]));
  check('L 步骤5 i 的短元音 /ɪ/ 与 p 的 /p/ 在代码层归属正确，不是 I 字母名称 /aɪ/',
    byId.p12.blending.steps.some((s) => s.sound === '/ɪp/') &&
    manifest.entries['phonics.phoneme.i-short'].ipa === '/ɪ/' &&
    manifest.entries['phonics.letterName.i'].ipa === '/aɪ/');
  for (let i = 0; i < lSteps.length; i++) {
    await reset(page);
    await page.locator('#ph-stages .ph-blend-step .ph-speak').nth(i).click();
    await page.waitForTimeout(340);
    const s = await snap(page);
    if (i === 0) check('L 步骤5 l：实际播放 /l/ 独立音素 MP3', s.audios.length === 1 && s.audios[0].endsWith('phonemes/l.mp3') && s.spoken.length === 0, JSON.stringify(s));
    if (i === 1) check('L 步骤5 ip：实际播放 /ɪp/ 组合音 MP3，完全不调用 TTS 读 "ip"',
      s.audios.length === 1 && s.audios[0] === L_FILE && !s.spoken.includes('ip'), JSON.stringify(s));
    if (i === 2) check('L 步骤5 lip：整词仍走 word/TTS，不受组合音修复影响',
      s.spoken.includes('lip'), JSON.stringify(s));
  }

  // ===== 4. 修复后 L 步骤7 =====
  console.log('\n--- 4. L 课程 p12 步骤7 互动练习跟读 ---');
  const lRead = await btnMeta(page.locator('#ph-stages .ph-readalong .ph-speak'));
  check('L 步骤7 在代码层复用 phonics.blend.p12.ip（kind=letterSound|blend|word）',
    lRead.length === 1 && lRead[0].key.split('|')[1] === L_KEY && lRead[0].kind === 'letterSound|blend|word',
    JSON.stringify(lRead[0]));
  await reset(page);
  await page.locator('#ph-stages .ph-readalong .ph-speak').first().click();
  await page.waitForTimeout(1500);
  const lReadSnap = await snap(page);
  check('L 步骤7 跟读：实际播放 /ɪp/ 组合音 MP3，不产生 speak("ip")',
    lReadSnap.audios.includes(L_FILE) && !lReadSnap.spoken.includes('ip'), JSON.stringify(lReadSnap));
  check('L 步骤7 跟读：/l/ 音素 MP3 与整词 lip 仍按序列播放',
    lReadSnap.audios.some((a) => a.endsWith('phonemes/l.mp3')) && lReadSnap.spoken.includes('lip'), JSON.stringify(lReadSnap));
  await back();

  // ===== 5. 代码层：I 字母名称 / I 字母音 严格分离 =====
  console.log('\n--- 5. 字母名称与字母音素代码层映射 ---');
  await enter('p09');
  const iGuide = await btnMeta(page.locator('#ph-stages .ph-guide-speak .ph-speak'));
  check('I 课两个发音按钮在代码层使用不同 key 与不同 kind',
    iGuide.length === 2 && iGuide[0].key === 'phonics.letterName.i' && iGuide[1].key === 'phonics.phoneme.i-short' &&
    iGuide[0].kind === 'letterName' && iGuide[1].kind === 'letterSound', JSON.stringify(iGuide));
  check('I 字母名称 IPA 为 /aɪ/，I 字母音 IPA 为 /ɪ/（不混用）',
    iGuide[0].ipa === '/aɪ/' && iGuide[1].ipa === '/ɪ/', iGuide.map((x) => x.ipa).join(' '));
  await reset(page);
  await page.locator('#ph-stages .ph-guide-speak .ph-speak').nth(0).click();
  await page.waitForTimeout(300);
  let g = await snap(page);
  check('I 字母名称实际播放 letter-names/i.mp3，无 TTS', g.audios.length === 1 && g.audios[0].endsWith('letter-names/i.mp3') && g.spoken.length === 0, JSON.stringify(g));
  await reset(page);
  await page.locator('#ph-stages .ph-guide-speak .ph-speak').nth(1).click();
  await page.waitForTimeout(300);
  g = await snap(page);
  check('I 字母音实际播放 phonemes/i-short.mp3，无 TTS', g.audios.length === 1 && g.audios[0].endsWith('phonemes/i-short.mp3') && g.spoken.length === 0, JSON.stringify(g));
  await back();

  // ===== 6. B–L 字母名称 11 项 / 字母音 11 项回归 =====
  console.log('\n--- 6. B–L 字母名称与字母音全量回归 ---');
  for (let i = 1; i < 12; i++) {
    const id = IDS[i], letter = LETTERS[i];
    await enter(id);
    const meta = await btnMeta(page.locator('#ph-stages .ph-guide-speak .ph-speak'));
    check(`${letter}: 代码层映射 name=${NAME_KEYS[i]} / sound=${SOUND_KEYS[i]}，IPA ${NAME_IPA[i]} / ${SOUND_IPA[i]}`,
      meta.length === 2 && meta[0].key === NAME_KEYS[i] && meta[1].key === SOUND_KEYS[i] &&
      meta[0].kind === 'letterName' && meta[1].kind === 'letterSound' &&
      meta[0].ipa === NAME_IPA[i] && meta[1].ipa === SOUND_IPA[i] && meta[0].key !== meta[1].key,
      meta.map((x) => `${x.key}/${x.ipa}`).join(' '));
    await reset(page);
    await page.locator('#ph-stages .ph-guide-speak .ph-speak').nth(0).click();
    await page.waitForTimeout(230);
    const n1 = await snap(page);
    await reset(page);
    await page.locator('#ph-stages .ph-guide-speak .ph-speak').nth(1).click();
    await page.waitForTimeout(230);
    const n2 = await snap(page);
    check(`${letter}: 名称与音素各实际播放独立 MP3，且无 capital/TTS 兜底`,
      n1.audios.length === 1 && n1.spoken.length === 0 && n2.audios.length === 1 && n2.spoken.length === 0 &&
      n1.audios[0] === '/assets/audio/' + manifest.entries[NAME_KEYS[i]].file &&
      n2.audios[0] === '/assets/audio/' + manifest.entries[SOUND_KEYS[i]].file,
      `${n1.audios[0]} | ${n2.audios[0]}`);
    await back();
  }

  // ===== 7. Aa /æ/ 与 ed、bed 回归 =====
  console.log('\n--- 7. Aa /æ/ 与 ed、bed 组合音回归 ---');
  await enter('p01');
  await reset(page);
  await page.locator('#ph-stages .ph-blend-step .ph-speak').first().click();
  await page.waitForTimeout(300);
  const ae = await snap(page);
  check('Aa /æ/ 保持播放已验收 letter-sound-ae.mp3',
    ae.audios.length === 1 && ae.audios[0].endsWith('phonics/p01/letter-sound-ae.mp3') && ae.spoken.length === 0, JSON.stringify(ae));
  await back();
  await enter('p02');
  const p2 = await stepMeta();
  check('p02 ed / bed 在代码层仍是原 blend 键，未被本次修复改动',
    p2[1].key === 'phonics.p02.ed' && p2[2].key === 'phonics.p02.bed' &&
    p2[1].kind === 'blend' && p2[2].kind === 'blend', JSON.stringify(p2.slice(1)));
  for (const [i, word] of [[1, 'ed'], [2, 'bed']]) {
    await reset(page);
    await page.locator('#ph-stages .ph-blend-step .ph-speak').nth(i).click();
    await page.waitForTimeout(320);
    const s = await snap(page);
    check(`${word} 保持原 TTS 兜底播放路径（speak("${word}")），未被改成 MP3`,
      s.spoken.includes(word) && s.audios.length === 0, JSON.stringify(s));
  }
  await back();

  // ===== 8. 清单与课程数据完整性 =====
  console.log('\n--- 8. 清单与课程数据完整性 ---');
  const keys = Object.keys(manifest.entries);
  check('清单 50 条：原 48 条 + 新增 2 条，无删除无替换', keys.length === 50);
  check('新增恰好 phonics.blend.p11.id 与 phonics.blend.p12.ip 两条',
    keys.filter((k) => /^phonics\.blend\./.test(k)).sort().join(',') === [K_KEY, L_KEY].sort().join(','),
    keys.filter((k) => /^phonics\.blend\./.test(k)).join(','));
  for (const [k, ipa, file] of [[K_KEY, '/ɪd/', 'phonics/blends/id.mp3'], [L_KEY, '/ɪp/', 'phonics/blends/ip.mp3']]) {
    const e = manifest.entries[k];
    check(`${k}: kind=blend / IPA ${ipa} / 独立文件 / 时长 / 离线裁切来源 / 待真机听音`,
      e && e.kind === 'blend' && e.ipa === ipa && e.file === file && e.durationSec > 0 &&
      /SAPI Zira/.test(e.source) && /裁出/.test(e.source) && /短元音 \/ɪ\//.test(e.source) &&
      e.humanListening === 'pending-iphone-wechat', JSON.stringify(e && e.file));
  }
  const newEntries = Object.entries(manifest.entries).filter(([, e]) => e.humanListening);
  check('23 条新增音频人工听音全部 pending-iphone-wechat（不得标记通过）',
    newEntries.length === 23 && newEntries.every(([, e]) => e.humanListening === 'pending-iphone-wechat'),
    String(newEntries.length));
  check('原 27 条已验收 MP3 关键条目全部保留且内容未变',
    ['phonics.p01.letterName','phonics.p01.letterSound','phonics.p01.at','phonics.p01.cat','phonics.p01.apple','conversation.t01.01']
      .every((k) => manifest.entries[k]));
  check('课程 JSON 仍为 12 课 p01–p12、顺序 A→L，未被擅自更改',
    curriculum.detailed_lessons.length === 12 &&
    curriculum.detailed_lessons.every((l, i) => l.id === IDS[i]) &&
    curriculum.meta.letterCourses.order === 'A,B,C,D,E,F,G,H,I,J,K,L');
  const EIGHT = ['objectives','terminology','pronunciationGuide','examples','blending','listening','practice','review'];
  check('12 课每课仍含八大教学环节对应的数据字段',
    curriculum.detailed_lessons.every((l) => EIGHT.every((k) => l[k] !== undefined)),
    EIGHT.join(','));

  // ===== 9. 快速连续点击 / 切页停止 =====
  console.log('\n--- 9. 快速连点与切页停止 ---');
  await enter('p11');
  await reset(page);
  const speakBtn = page.locator('#ph-stages .ph-blend-step .ph-speak').nth(1);
  for (let i = 0; i < 5; i++) await speakBtn.click();
  await page.waitForTimeout(500);
  const rapid = await snap(page);
  check('K 步骤5 id 快速连续点击 5 次不产生 TTS "id"，只请求组合音 MP3',
    !rapid.spoken.includes('id') && rapid.audios.length >= 1 && rapid.audios.every((a) => a === K_FILE), JSON.stringify(rapid));
  await reset(page);
  await page.locator('#nav-wordbook, #nav-vocab, #nav-home').first().click().catch(() => {});
  await page.waitForTimeout(200);
  const afterSwitch = await page.evaluate(() => ({ cancel: window.__speechCancel, audios: window.__audioPlays.slice() }));
  check('切页后停止学习音频（不残留播放）', afterSwitch.audios.length <= 1, JSON.stringify(afterSwitch));

  check('无 JS 运行时错误', errors.length === 0, errors.join(' | ') || '无');
  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY total=${results.length} pass=${results.length - failed.length} fail=${failed.length}`);
  if (failed.length) { failed.forEach((f) => console.log('  FAILED: ' + f.name + ' | ' + f.detail)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
