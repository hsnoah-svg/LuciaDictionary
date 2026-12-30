// ---------------------------------------------------------------------------
// 地道英语口语屋 · 趣味闯关数据层（阶段3 第三批）
// 题目只从 v0.4-sample-final 的 100 词词库与 p01-p03 拼读课程生成，
// 不改写、不扩充教学内容。进度仅存关卡成绩（本地、无个人信息）。
// ---------------------------------------------------------------------------

import {
  loadJsonAsset,
  readStoredJson,
  subscribeStorage,
  writeStoredJson,
} from "./storage.js";
import { loadKidsVocab } from "./kids-vocab.js";
import { loadKidsPhonics, phonicsAssetUrl } from "./kids-phonics.js";

export const KIDS_GAME_PROGRESS_KEY = "kids-game-progress";

export const GAME_LEVELS = [
  {
    id: "g1",
    title: "颜色小达人",
    icon: "🎨",
    desc: "认颜色、听单词，轻松拿星星",
    source: "vocab",
    category: "颜色",
  },
  {
    id: "g2",
    title: "拼读小勇士",
    icon: "🔤",
    desc: "Aa / Bb / Cc，听音辨音和拼一拼",
    source: "phonics",
  },
  {
    id: "g3",
    title: "动物小达人",
    icon: "🐼",
    desc: "认动物、听发音，再闯一关",
    source: "vocab",
    category: "动物",
  },
];

const KNOWN_IDS = GAME_LEVELS.map((level) => level.id);

function safeCount(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

export function normalizeGameProgress(value) {
  const raw =
    value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const out = {};
  for (const id of KNOWN_IDS) {
    if (!raw[id]) continue;
    out[id] = {
      done: raw[id].done === true,
      score: safeCount(raw[id].score),
      total: safeCount(raw[id].total),
      stars: Math.min(3, safeCount(raw[id].stars)),
      t: safeCount(raw[id].t),
    };
  }
  return out;
}

let progressCache = null;

subscribeStorage(({ key, external }) => {
  if (external && (key === KIDS_GAME_PROGRESS_KEY || key === null))
    progressCache = null;
});

export function invalidateGameProgressCache() {
  progressCache = null;
}

export function getGameProgress() {
  if (!progressCache) {
    progressCache = normalizeGameProgress(
      readStoredJson(KIDS_GAME_PROGRESS_KEY, {}),
    );
  }
  return progressCache;
}

export function starsFor(score, total) {
  const s = safeCount(score);
  const t = safeCount(total);
  if (!t) return 0;
  if (s >= t) return 3;
  if (s >= Math.ceil(t / 2)) return 2;
  return 1;
}

export function completeGameLevel(id, { score = 0, total = 0 } = {}, now = Date.now()) {
  if (!KNOWN_IDS.includes(id)) return false;
  const all = getGameProgress();
  const stars = starsFor(score, total);
  const prev = all[id];
  // 重玩时保留更好的成绩；星星与成绩同步，不让奖励倒退。
  const better = !prev || score > prev.score;
  all[id] = {
    done: true,
    score: better ? safeCount(score) : prev.score,
    total: better ? safeCount(total) : prev.total,
    stars: better ? stars : prev.stars,
    t: now,
  };
  const ok = writeStoredJson(KIDS_GAME_PROGRESS_KEY, all);
  if (!ok) progressCache = null;
  return ok;
}

export function getGameSummary() {
  const all = getGameProgress();
  const done = KNOWN_IDS.filter((id) => all[id]?.done).length;
  return {
    done,
    total: KNOWN_IDS.length,
    stars: KNOWN_IDS.reduce((sum, id) => sum + (all[id]?.stars || 0), 0),
  };
}

function distinctWords(words, count, exclude = []) {
  const seen = new Set(exclude.map((w) => String(w).toLowerCase()));
  const out = [];
  for (const word of words) {
    const key = String(word).toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(word);
    if (out.length >= count) break;
  }
  return out;
}

function vocabQuestions(words, category) {
  const pool = words.filter((w) => w.category === category).slice(0, 4);
  return pool.map((item, index) => {
    const others = words.filter(
      (w) => w.category === category && w.word !== item.word,
    );
    const isMeaning = index % 2 === 0;
    const correct = isMeaning ? item.meaning : item.word;
    const distractors = distinctWords(
      isMeaning
        ? others.map((w) => w.meaning)
        : others.map((w) => w.word),
      2,
      [correct],
    );
    return {
      id: `${category}-${index + 1}`,
      type: isMeaning ? "choice" : "listen",
      prompt: isMeaning
        ? `“${item.word}”是什么意思？`
        : "听一听，选出你听到的单词。",
      speakText: isMeaning ? "" : item.word,
      options: [correct, ...distractors].map((value) => ({
        value,
        label: value,
      })),
      answer: correct,
      hint: isMeaning
        ? `小提示：${item.exampleZh}`
        : `小提示：这个词的意思是「${item.meaning}」。`,
      success: isMeaning
        ? `记住啦！${item.word} 就是「${item.meaning}」。`
        : `听对啦！${item.word} 是「${item.meaning}」。`,
      source: "100词词库",
    };
  });
}

function phonicsQuestions(lessons) {
  const byId = Object.fromEntries(lessons.map((lesson) => [lesson.id, lesson]));
  const p01 = byId.p01;
  const p02 = byId.p02;
  const p03 = byId.p03;
  if (!p01 || !p02 || !p03) return [];

  const questions = [];
  const listening = p01.listening;
  questions.push({
    id: "p01-listening",
    type: "listen",
    prompt: listening.prompt,
    speakText: listening.answer,
    options: listening.options.map((value) => ({ value, label: value })),
    answer: listening.answer,
    hint: listening.explainWrong,
    success: listening.explainRight,
    source: "Aa 自然拼读",
  });

  const match = (p01.practice || []).find((q) => q.options && q.answer);
  if (match) {
    questions.push({
      id: "p01-match",
      type: "match",
      prompt: match.prompt,
      speakText: p01.examples?.find((e) => e.word === "ant")?.word || "ant",
      options: match.options.map((value) => ({ value, label: value })),
      answer: match.answer,
      hint: "小提示：想一想 ant 开头是哪个字母音。",
      success: "对啦！A a 在 ant 里发短音 /æ/。",
      source: "Aa 自然拼读",
    });
  }

  const bPractice = (p02.practice || []).find((q) => q.options && q.answer);
  if (bPractice) {
    questions.push({
      id: "p02-listen",
      type: "listen",
      prompt: bPractice.prompt,
      speakText: bPractice.answer,
      options: bPractice.options.map((value) => ({ value, label: value })),
      answer: bPractice.answer,
      hint: bPractice.explain || "小提示：再听一遍，找双唇闭紧再打开的那个音。",
      success: "听对啦！这个单词以 /b/ 开头。",
      source: "Bb 自然拼读",
    });
  }

  const cListening = p03.listening;
  questions.push({
    id: "p03-listening",
    type: "listen",
    prompt: cListening.prompt,
    speakText: cListening.answer,
    options: cListening.options.map((value) => ({ value, label: value })),
    answer: cListening.answer,
    hint: cListening.explainWrong,
    success: cListening.explainRight,
    source: "Cc 自然拼读",
  });

  const cat = (p01.examples || []).find((e) => e.word === "cat");
  if (cat?.phonemes?.length) {
    const choices = distinctWords(
      (p01.examples || []).map((e) => e.word),
      2,
      [cat.word],
    );
    questions.push({
      id: "p01-blend",
      type: "blend",
      prompt: `拼一拼：${cat.phonemes.join(" + ")} → 是哪个单词？`,
      speakText: cat.word,
      options: [cat.word, ...choices].map((value) => ({ value, label: value })),
      answer: cat.word,
      hint: cat.note,
      success: "拼对啦！把音素连起来，就是 cat。",
      source: "Aa 自然拼读",
    });
  }

  return questions;
}

export function buildLevels(vocabData, phonicsData) {
  const words = Array.isArray(vocabData?.words) ? vocabData.words : [];
  const lessons = Array.isArray(phonicsData?.lessons)
    ? phonicsData.lessons
    : [];
  const bySource = {
    vocab: (level) => vocabQuestions(words, level.category),
    phonics: () => phonicsQuestions(lessons),
  };
  return GAME_LEVELS.map((level) => ({
    ...level,
    questions: (bySource[level.source] || (() => []))(level),
  })).filter((level) => level.questions.length >= 2);
}

let gamePromise = null;
let gameCache = null;

export function loadGameData() {
  if (gameCache) return Promise.resolve(gameCache);
  if (!gamePromise) {
    gamePromise = Promise.all([loadKidsVocab(), loadKidsPhonics()])
      .then(([vocab, phonics]) => {
        const levels = buildLevels(vocab, phonics);
        if (levels.length) {
          gameCache = { levels, vocab, phonics };
        } else {
          gamePromise = null;
        }
        return gameCache;
      })
      .catch(() => {
        gamePromise = null;
        return null;
      });
  }
  return gamePromise;
}

// 离线兜底：内置静态资源加载失败时仍可用 v0.4 词库/拼读资源重试一次。
export function loadGameDataWithFallback() {
  return loadGameData().then((data) => {
    if (data) return data;
    return Promise.all([
      loadJsonAsset("assets/primary-100.json", null),
      loadJsonAsset(phonicsAssetUrl(), null),
    ]).then(([vocab, phonics]) => {
      const levels = buildLevels(vocab, phonics);
      if (levels.length) gameCache = { levels, vocab, phonics };
      return gameCache;
    });
  });
}
