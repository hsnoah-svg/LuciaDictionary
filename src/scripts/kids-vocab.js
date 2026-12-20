// ---------------------------------------------------------------------------
// 地道英语口语屋 · 小学词库数据层（阶段3 第一批）
// 复用 storage.js 的本地存储机制；词库为内置静态资源，不联网、不付费。
// 仅保存词级别的学习进度（学习的词、次数、时间），不收集任何儿童个人信息。
// ---------------------------------------------------------------------------

import {
  readStoredJson,
  writeStoredJson,
  subscribeStorage,
  loadJsonAsset,
} from "./storage.js";

export const KIDS_VOCAB_ASSET = "assets/primary-100.json";
export const KIDS_VOCAB_PROGRESS_KEY = "kids-vocab-progress";

export const LEVELS = ["G1-2", "G3-4", "G5-6"];
export const LEVEL_LABELS = {
  "G1-2": "低年级",
  "G3-4": "中年级",
  "G5-6": "高年级",
};
export const ALL = "all";

// 进度条目：{ s: 发音次数, l: 收藏次数, t: 最近学习时间戳 }
// 以单词（小写）为键，不关联任何设备标识、账号或身份信息。
function safeCount(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function normalizeEntry(raw) {
  return {
    s: safeCount(raw?.s),
    l: safeCount(raw?.l),
    t: safeCount(raw?.t),
  };
}

export function normalizeProgress(value) {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const out = {};
  for (const [key, entry] of Object.entries(raw)) {
    const word = String(key).toLowerCase().trim();
    if (!word) continue;
    out[word] = normalizeEntry(entry);
  }
  return out;
}

let progressCache = null;

subscribeStorage(({ key, external }) => {
  if (external && (key === KIDS_VOCAB_PROGRESS_KEY || key === null))
    progressCache = null;
});

// 供测试与多标签页场景重置内存缓存。
export function invalidateVocabProgressCache() {
  progressCache = null;
}

export function getVocabProgress() {
  if (!progressCache) {
    progressCache = normalizeProgress(
      readStoredJson(KIDS_VOCAB_PROGRESS_KEY, {}),
    );
  }
  return progressCache;
}

export function getVocabProgressSummary() {
  const all = getVocabProgress();
  const words = Object.keys(all);
  return {
    learned: words.length,
    speaks: words.reduce((sum, w) => sum + (all[w].s || 0), 0),
    stars: words.reduce((sum, w) => sum + (all[w].l || 0), 0),
  };
}

// 记录一次学习动作（发音/收藏）。kind 为 "speak" 或 "star"。
export function recordVocabActivity(word, kind = "speak", now = Date.now()) {
  const key = String(word || "")
    .toLowerCase()
    .trim();
  if (!key || (kind !== "speak" && kind !== "star")) return false;
  const all = getVocabProgress();
  const prev = all[key] || normalizeEntry(null);
  all[key] = {
    s: prev.s + (kind === "speak" ? 1 : 0),
    l: prev.l + (kind === "star" ? 1 : 0),
    t: now,
  };
  const ok = writeStoredJson(KIDS_VOCAB_PROGRESS_KEY, all);
  if (!ok) progressCache = null;
  return ok;
}

function normalizeWord(raw) {
  const word = String(raw?.word || "")
    .trim()
    .toLowerCase();
  if (!word) return null;
  return {
    word,
    phonetic: String(raw?.phonetic || ""),
    pos: String(raw?.pos || ""),
    meaning: String(raw?.meaning || ""),
    level: LEVELS.includes(raw?.level) ? raw.level : "G3-4",
    category: String(raw?.category || "其他"),
    example: String(raw?.example || ""),
    exampleZh: String(raw?.exampleZh || ""),
  };
}

export function normalizeVocab(data) {
  const rawWords = Array.isArray(data?.words) ? data.words : [];
  const seen = new Set();
  const words = [];
  for (const raw of rawWords) {
    const item = normalizeWord(raw);
    if (!item || seen.has(item.word)) continue;
    seen.add(item.word);
    words.push(item);
  }
  return {
    meta: data?.meta && typeof data.meta === "object" ? data.meta : {},
    words,
  };
}

let vocabPromise = null;
let vocabCache = null;

export function loadKidsVocab() {
  if (vocabCache) return Promise.resolve(vocabCache);
  if (!vocabPromise) {
    vocabPromise = loadJsonAsset(KIDS_VOCAB_ASSET, null).then((data) => {
      const normalized = normalizeVocab(data);
      if (normalized.words.length) vocabCache = normalized;
      else vocabPromise = null;
      return vocabCache;
    });
  }
  return vocabPromise;
}

export function getCategories(words) {
  const counts = new Map();
  for (const word of words) {
    counts.set(word.category, (counts.get(word.category) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
    .map(([category, count]) => ({ category, count }));
}

export function filterWords(words, { level = ALL, category = ALL } = {}) {
  return words.filter(
    (word) =>
      (level === ALL || word.level === level) &&
      (category === ALL || word.category === category),
  );
}
