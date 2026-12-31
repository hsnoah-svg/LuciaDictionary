/* A–L 结构修正 · 自然拼读 D–L 九课（p04–p12）真实 DOM 交互回归
 * 真实点击 + DOM / localStorage 断言；微信内置浏览器 UA（iPhone）+ 390x844 视口。
 * 说明：TTS 使用桩记录「实际发起的朗读请求」，不等同于真机扬声器出声。
 */
const { chromium } = require('@playwright/test');
const fs = require('fs');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:54321';
const OUT = 'screenshots/stage6-phonics-p04-p06/';
fs.mkdirSync(OUT, { recursive: true });

const WECHAT_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x1800282a) NetType/WIFI Language/zh_CN';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

const TAP = () => {
  window.__spoken = [];
  window.__audioPlays = [];
  window.__speechCancel = 0;
  const NativeAudio = window.Audio;
  if (NativeAudio) {
    const WA = function (src) {
      const a = new NativeAudio(src);
      window.__audioPlays.push(String(src));
      return a;
    };
    WA.prototype = NativeAudio.prototype;
    window.Audio = WA;
  }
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
      const origCancel = synth.cancel.bind(synth);
      synth.cancel = () => {
        window.__speechCancel += 1;
        try { origCancel(); } catch (e) {}
      };
    } catch (e) {}
    try {
      synth.speak = () => {};
    } catch (e) {}
  }
};

const IPA_CHARS = /[æɛɪɡɑʌɒɜːʃʒŋθð]/;

const LESSONS = [
  { id: 'p04', name: 'Dd', names: ['D'], ipa: '/d/', phonemeKey: 'phonics.phoneme.d', title: '字母 D d：音 /d/' },
  { id: 'p05', name: 'Ee', names: ['E'], ipa: '/ɛ/', phonemeKey: 'phonics.phoneme.e-short', title: '字母 E e：短音 /ɛ/' },
  { id: 'p06', name: 'Ff', names: ['F'], ipa: '/f/', phonemeKey: 'phonics.phoneme.f', title: '字母 F f：音 /f/' },
  { id: 'p07', name: 'Gg', names: ['G'], ipa: '/ɡ/', phonemeKey: 'phonics.phoneme.g', title: '字母 G g：硬音 /ɡ/' },
  { id: 'p08', name: 'Hh', names: ['H'], ipa: '/h/', phonemeKey: 'phonics.phoneme.h', title: '字母 H h：音 /h/' },
  { id: 'p09', name: 'Ii', names: ['I'], ipa: '/ɪ/', phonemeKey: 'phonics.phoneme.i-short', title: '字母 I i：短音 /ɪ/' },
  { id: 'p10', name: 'Jj', names: ['J'], ipa: '/dʒ/', phonemeKey: 'phonics.phoneme.j-sound', title: '字母 J j：音 /dʒ/' },
  { id: 'p11', name: 'Kk', names: ['K'], ipa: '/k/', phonemeKey: 'phonics.phoneme.k', title: '字母 K k：音 /k/' },
  { id: 'p12', name: 'Ll', names: ['L'], ipa: '/l/', phonemeKey: 'phonics.phoneme.l', title: '字母 L l：音 /l/' },
];

const STAGE_TITLES = [
  '学习目标', '名称、发音与音素', '发音指导', '例词',
  '拼读过程', '听音辨音', '互动练习', '课后复习',
];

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
  await ctx.addInitScript(TAP);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  const data = await page.evaluate(async () => (await fetch('/assets/phonics-curriculum.json')).json());
  const byId = Object.fromEntries(data.detailed_lessons.map((l) => [l.id, l]));

  // ===== 课程列表 =====
  await page.locator('#nav-phonics').click();
  await page.waitForTimeout(400);
  check('拼读页可见', await page.locator('#pg-phonics').isVisible());
  check('课程列表 12 课', (await page.locator('.ph-course-card').count()) === 12, `实际 ${await page.locator('.ph-course-card').count()}`);
  const ids = await page.locator('.ph-course-card').evaluateAll((els) => els.map((e) => e.dataset.lesson));
  check('课程顺序 p01–p12', ids.join(',') === Array.from({length:12},(_,i)=>`p${String(i+1).padStart(2,'0')}`).join(','), ids.join(','));
  const badges = await page.locator('.ph-course-letter').allInnerTexts();
  check('徽章文案 Aa–Ll 十二个独立字母', badges.join('|') === 'Aa|Bb|Cc|Dd|Ee|Ff|Gg|Hh|Ii|Jj|Kk|Ll', badges.join('|'));
  check('进度显示 0 / 12', (await page.locator('#ph-progress').innerText()).includes('已完成 0 / 12'), (await page.locator('#ph-progress').innerText()).replace(/\n/g, ' '));
  await page.screenshot({ path: OUT + '01_course_list.png' });

  // ===== 旧课 p01–p03 发音按钮不退化 =====
  await page.locator('.ph-course-card[data-lesson="p01"]').click();
  await page.waitForTimeout(250);
  let guideBtns = await page.locator('#ph-stages .ph-guide-speak .ph-speak').allInnerTexts();
  check('p01 发音指导仍为 2 个按钮（听字母名称/听字母音）', guideBtns.length === 2 && guideBtns.some((t) => t.includes('听字母名称')) && guideBtns.some((t) => t.includes('听字母音')), guideBtns.join(' / '));
  const p01Targets = await page.locator('#ph-stages .ph-guide-speak .ph-speak').evaluateAll((els) => els.map((e) => ({ key: e.dataset.speakTarget, aria: e.getAttribute('aria-label') })));
  check('p01 字母名称/字母音仍绑定原 MP3 键（不退化）', p01Targets[0].key === 'phonics.p01.letterName' && p01Targets[1].key === 'phonics.p01.letterSound' && p01Targets[1].aria.includes('/æ/'), JSON.stringify(p01Targets));
  await page.locator('.ph-back').click();
  await page.waitForTimeout(200);

  // ===== 逐课：p04–p06 =====
  let spoken = [];
  for (const L of LESSONS) {
    const lesson = byId[L.id];
    await page.locator(`.ph-course-card[data-lesson="${L.id}"]`).click();
    await page.waitForTimeout(280);
    check(`${L.name}: 详情页可见且标题正确`, (await page.locator('.ph-detail-title').innerText()).includes(L.title), (await page.locator('.ph-detail-title').innerText()).replace(/\n/g, ' '));

    // 1) 八大环节
    const stageCount = await page.locator('#ph-stages .ph-stage').count();
    const titles = (await page.locator('#ph-stages .ph-stage-title').allInnerTexts()).map((t) => t.replace(/\s+/g, ''));
    check(`${L.name}: 八大环节齐全`, stageCount === 8 && STAGE_TITLES.every((t, i) => titles[i] && titles[i].includes(t)), titles.join('|'));

    // 2) 发音指导：1 个字母名称 + 1 个字母音按钮（一字母一课）
    const btns = page.locator('#ph-stages .ph-guide-speak .ph-speak');
    const btnLabels = await btns.allInnerTexts();
    check(`${L.name}: 发音指导 2 个按钮（名称 / 字母音）`, btnLabels.length === 2, btnLabels.join(' / '));
    const keys = await btns.evaluateAll((els) => els.map((e) => ({
      key: e.dataset.speakTarget, kind: e.dataset.audioKind,
      ipa: e.dataset.ipa, state: e.dataset.audioState,
    })));
    check(`${L.name}: 字母音映射到独立音素键 ${L.phonemeKey}（不是例词/名称键）`,
      keys[0].kind === 'letterName' && keys[1].kind === 'letterSound' &&
      keys[1].key === L.phonemeKey && keys[1].ipa === L.ipa && keys[1].state === 'ready',
      JSON.stringify(keys));

    // 3) 字母名称播放独立 MP3，绝不调用 TTS（消除 capital）
    await page.evaluate(() => { window.__spoken = []; window.__audioPlays = []; });
    await btns.nth(0).click();
    await page.waitForTimeout(80);
    spoken = await page.evaluate(() => window.__spoken.slice());
    const nameAu = await page.evaluate(() => window.__audioPlays.slice());
    check(`${L.name}: 字母名称播放独立 MP3 且不调用 TTS（无 capital/uppercase/lowercase）`,
      spoken.length === 0 && nameAu.length === 1 &&
      nameAu[0].includes(`letter-names/${L.names[0].toLowerCase()}.mp3`) &&
      !spoken.some((t) => /capital|uppercase|lowercase/i.test(t)),
      JSON.stringify({ spoken, nameAu }));

    // 4) 字母音播放独立音素 MP3，不用例词/字母名/IPA 字符
    await page.evaluate(() => { window.__spoken = []; window.__audioPlays = []; });
    await btns.nth(1).click();
    await page.waitForTimeout(80);
    spoken = await page.evaluate(() => window.__spoken.slice());
    const soundAu = await page.evaluate(() => window.__audioPlays.slice());
    check(`${L.name}: 字母音 ${L.ipa} 实际播放独立音素 MP3，不用例词/字母名/IPA`,
      spoken.length === 0 && soundAu.length === 1 &&
      soundAu[0].includes(`phonemes/${L.phonemeKey.split('.').pop()}.mp3`) &&
      !spoken.some((t) => IPA_CHARS.test(t)), JSON.stringify({ spoken, soundAu }));

    // 5) 连续快速点击名称/例词按钮：每次先停止上一条 MP3，不把 IPA 交给 TTS
    await page.evaluate(() => { window.__spoken = []; window.__audioPlays = []; window.__speechCancel = 0; });
    const exampleBtn = page.locator('#ph-stages .ph-example .ph-speak').first();
    for (let i = 0; i < 3; i++) {
      await btns.nth(0).click();
      await page.waitForTimeout(25);
      await exampleBtn.click();
      await page.waitForTimeout(25);
    }
    const rapid = await page.evaluate(() => ({ spoken: window.__spoken.slice(), audios: window.__audioPlays.slice(), cancel: window.__speechCancel }));
    check(`${L.name}: 快速连点：名称 3 次走 MP3、例词 3 次走 word/TTS，无 IPA 朗读/capital`,
      rapid.audios.length === 3 &&
      rapid.audios.every((u) => u.includes(`letter-names/${L.names[0].toLowerCase()}.mp3`)) &&
      rapid.cancel >= 3 && rapid.spoken.length === 3 &&
      !rapid.spoken.some((t) => IPA_CHARS.test(t) || /capital|uppercase|lowercase/i.test(t) || t === L.names[0]),
      JSON.stringify(rapid));

    // 6) 例词：数量、拼写拆分、音素、释义、备注与数据一致
    const exDom = await page.locator('#ph-stages .ph-example').count();
    const exText = await page.locator('#ph-stages').innerText();
    const exOk = lesson.examples.every((ex) =>
      exText.includes(ex.word) && exText.includes(ex.phonetic) && exText.includes(ex.cn) &&
      exText.includes(ex.spellingLetters.join(' - ')) && exText.includes(ex.phonemes.join(' + ')) &&
      exText.includes(ex.note.slice(0, 12))
    );
    check(`${L.name}: 例词 ${lesson.examples.length} 个全部渲染（拼写/音素/释义/备注）`, exDom === lesson.examples.length && exOk, `例词数 ${exDom}`);
    await page.evaluate(() => { window.__spoken = []; });
    await page.locator('#ph-stages .ph-example .ph-speak').first().click();
    await page.waitForTimeout(80);
    spoken = await page.evaluate(() => window.__spoken.slice());
    check(`${L.name}: 首例词「听单词」朗读 ${lesson.examples[0].word}`, spoken[spoken.length - 1] === lesson.examples[0].word, JSON.stringify(spoken));

    // 7) 拼读过程：3 步 + 概念 + 音标文本
    const steps = lesson.blending.steps;
    const stepTexts = await page.locator('#ph-stages .ph-blend-step .ph-blend-sound').allInnerTexts();
    const conceptShown = exText.includes(lesson.blending.concept);
    check(`${L.name}: 拼读过程 3 步与音标一致`, stepTexts.length === 3 && steps.every((s, i) => stepTexts[i].trim() === s.sound) && conceptShown, stepTexts.join(' '));
    await page.evaluate(() => { window.__spoken = []; });
    await page.locator('#ph-stages .ph-blend-step .ph-speak').last().click();
    await page.waitForTimeout(80);
    spoken = await page.evaluate(() => window.__spoken.slice());
    check(`${L.name}: 拼读末步朗读完整词 ${steps[steps.length - 1].letters}`, spoken[spoken.length - 1] === steps[steps.length - 1].letters && !spoken.some((t) => IPA_CHARS.test(t)), JSON.stringify(spoken));

    // 8) 听音辨音：先播放单词再作答
    await page.evaluate(() => { window.__spoken = []; });
    await page.locator('#ph-stages .ph-listen-play').click();
    await page.waitForTimeout(80);
    spoken = await page.evaluate(() => window.__spoken.slice());
    check(`${L.name}: 听音辨音播放按钮朗读答案词 ${lesson.listening.answer}`, spoken[spoken.length - 1] === lesson.listening.answer, JSON.stringify(spoken));

    // 9) 全部点选题用数据驱动作答
    const qa = [{ answer: lesson.listening.answer }];
    (lesson.practice || []).forEach((q) => {
      if (q.answer !== undefined && q.options) qa.push({ answer: q.answer });
    });
    const blocks = page.locator('#ph-stages .ph-question');
    const blockCount = await blocks.count();
    check(`${L.name}: 可判分题目 ${qa.length} 道与 DOM 一致`, blockCount === qa.length, `DOM ${blockCount} / 数据 ${qa.length}`);
    for (let qi = 0; qi < qa.length; qi++) {
      const box = blocks.nth(qi);
      await box.scrollIntoViewIfNeeded();
      const answer = qa[qi].answer;
      const choices = Array.isArray(answer) ? answer : [answer];
      for (const c of choices) {
        await box.locator('.ph-option', { hasText: c }).first().click();
      }
      await box.locator('.ph-check').click();
      await page.waitForTimeout(60);
      const fbClass = await box.locator('.ph-feedback').getAttribute('class');
      check(`${L.name}: 第${qi + 1}题作答→答对反馈`, fbClass && fbClass.includes('ok'), `class=${fbClass}`);
    }

    // 10) 跟读题：点击「跟我读」产生朗读请求，无 IPA 字符
    await page.evaluate(() => { window.__spoken = []; });
    const readBtn = page.locator('#ph-stages .ph-readalong .ph-speak').first();
    await readBtn.scrollIntoViewIfNeeded();
    await readBtn.click();
    // p08 的跟读链含 /æt/ 的已验收 MP3，需等其 onended 后再检查后续朗读请求
    await page.waitForTimeout(900);
    const readSpoken = await page.evaluate(() => window.__spoken.slice());
    check(`${L.name}: 跟读按钮发起朗读且文本均为英文单词`, readSpoken.length >= 1 && readSpoken.every((t) => /^[a-z' -]+$/i.test(t)), JSON.stringify(readSpoken));

    // 11) 完成奖励与进度
    await page.waitForTimeout(150);
    const finishVisible = await page.locator('.ph-finish-card').isVisible();
    const finishText = finishVisible ? await page.locator('.ph-finish-card').innerText() : '';
    check(`${L.name}: 完成奖励卡 + 得分 + 星星`, finishVisible && finishText.includes('答对') && finishText.includes('⭐'), finishText.replace(/\n/g, ' ').slice(0, 60));
    const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-phonics-progress-al') || '{}'));
    check(`${L.name}: 进度写入 localStorage（done + 分数）`, prog[L.id] && prog[L.id].done === true && prog[L.id].correct === qa.length && prog[L.id].total === qa.length, JSON.stringify(prog[L.id]));
    await page.screenshot({ path: OUT + `02_${L.id}_finish.png` });

    await page.locator('.ph-finish-back').click();
    await page.waitForTimeout(200);
    const cardClass = await page.locator(`.ph-course-card[data-lesson="${L.id}"]`).getAttribute('class');
    check(`${L.name}: 返回列表显示已完成`, cardClass.includes('done'));
  }

  // ===== 刷新后进度保留 3 / 6 =====
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.locator('#nav-phonics').click();
  await page.waitForTimeout(350);
  const finished = await page.locator('.ph-course-state.finished').count();
  const progText = (await page.locator('#ph-progress').innerText()).replace(/\n/g, ' ');
  check('刷新后已完成 9 课且显示 9 / 12', finished === 9 && progText.includes('9 / 12'), `${finished} | ${progText}`);
  check('已完成的 p01–p03 仍为未完成（互不影响）', await page.locator('.ph-course-card[data-lesson="p01"]').getAttribute('class').then((c) => !c.includes('done')));

  // ===== 切页停止：在 p04 点击发音后切换页签，应调用 cancel =====
  await page.locator('.ph-course-card[data-lesson="p04"]').click();
  await page.waitForTimeout(250);
  await page.evaluate(() => { window.__speechCancel = 0; });
  await page.locator('#ph-stages .ph-guide-speak .ph-speak').first().click();
  await page.waitForTimeout(60);
  const beforeSwitch = await page.evaluate(() => window.__speechCancel);
  await page.locator('#nav-vocab').click();
  await page.waitForTimeout(350);
  const afterSwitch = await page.evaluate(() => window.__speechCancel);
  check('切页后停止朗读（speechSynthesis.cancel 被调用）', afterSwitch > beforeSwitch, `cancel ${beforeSwitch}→${afterSwitch}`);

  // ===== 返回拼读：详情停留 p04，点「返回课程列表」应停止朗读；再进 p06 验证不串课 =====
  await page.locator('#nav-phonics').click();
  await page.waitForTimeout(300);
  check('切回拼读仍停留在离开时的课程详情（现有行为）', await page.locator('#ph-detail').isVisible());
  await page.evaluate(() => { window.__speechCancel = 0; });
  await page.locator('#ph-stages .ph-guide-speak .ph-speak').first().click();
  await page.waitForTimeout(60);
  const beforeBack = await page.evaluate(() => window.__speechCancel);
  await page.locator('.ph-back').click();
  await page.waitForTimeout(250);
  const afterBack = await page.evaluate(() => window.__speechCancel);
  check('返回课程列表时停止朗读（cancel 增加）且列表可见', afterBack > beforeBack && (await page.locator('#ph-home').isVisible()), `cancel ${beforeBack}→${afterBack}`);
  await page.locator('.ph-course-card[data-lesson="p12"]').click();
  await page.waitForTimeout(250);
  const againText = await page.locator('.ph-detail-title').innerText();
  check('切换课程后进入 p12 标题正确', againText.includes('字母 L l：音 /l/'), againText.replace(/\n/g, ' '));
  check('重新进入后答题区未保留上一课已锁定状态（可重新作答）', (await page.locator('#ph-stages .ph-feedback.ok').count()) === 0);

  // ===== 横向溢出 =====
  const overflow = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }));
  check('拼读详情页无横向溢出', overflow.scrollW <= overflow.clientW + 1, JSON.stringify(overflow));

  // ===== 答错反馈（独立上下文）=====
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: WECHAT_UA });
  await ctx2.addInitScript(TAP);
  const p2 = await ctx2.newPage();
  await p2.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p2.locator('#nav-phonics').click();
  await p2.waitForTimeout(350);
  await p2.locator('.ph-course-card[data-lesson="p08"]').click();
  await p2.waitForTimeout(250);
  const q0 = p2.locator('.ph-question').first();
  // p08 听音辨音答案是 hat，故意选 gift
  await q0.locator('.ph-option', { hasText: 'gift' }).first().click();
  await q0.locator('.ph-check').click();
  await p2.waitForTimeout(80);
  const fb = await q0.locator('.ph-feedback').getAttribute('class');
  const fbText = await q0.locator('.ph-feedback').innerText();
  check('答错显示重试提示并给出正确答案 hat', fb.includes('retry') && fbText.includes('正确答案是 hat'), fbText.slice(0, 60));
  check('答错不写入完成进度', !(await p2.evaluate(() => JSON.parse(localStorage.getItem('kids-phonics-progress-al') || '{}').p08)));
  await ctx2.close();

  check('无 JS 运行错误', errors.length === 0, errors.join(' | ') || '无');

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log('\n==== 汇总（D–L 九课回归）====');
  console.log(`总检查 ${results.length} | 通过 ${results.length - failed.length} | 失败 ${failed.length}`);
  if (failed.length) {
    console.log('失败项:', failed.map((f) => f.name).join(', '));
    process.exit(1);
  }
})().catch((e) => {
  console.error('测试异常:', e);
  process.exit(2);
});
