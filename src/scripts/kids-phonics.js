// ---------------------------------------------------------------------------
// 地道英语口语屋 · 自然拼读数据层（阶段3 第二批）
// 内容基准：v0.4-sample-final（phonics-curriculum.json）。
// 已开发 p01(Aa)–p06(J–L) 六课：p01–p03 为前置批次已验收内容（不改写），
// p04–p06（D–F / G–I / J–L）为 iOS 第一批新增，逐字保留教学内容。
// 进度仅存课程完成状态与答题结果（本地、无个人信息），复用 storage.js 机制。
// ---------------------------------------------------------------------------

import {
  readStoredJson,
  writeStoredJson,
  subscribeStorage,
  loadJsonAsset,
} from "./storage.js";

export const KIDS_PHONICS_ASSET = "assets/phonics-curriculum.json";
// 课程资源内容版本号：课程 JSON 变更时同步递增。
// 旧版资源地址（无查询参数）会被 /assets/* 的缓存策略命中，iPhone 微信在部署后
// 仍可能拿到上一版 3 课 JSON，导致六课列表整体校验失败而空白。
export const KIDS_PHONICS_ASSET_VERSION = "20261230-p06";
export const KIDS_PHONICS_PROGRESS_KEY = "kids-phonics-progress";

// 带版本参数的课程 JSON 地址；cacheBuster 非空时追加唯一参数用于强制穿透缓存。
export function phonicsAssetUrl(cacheBuster = "") {
  const base = `${KIDS_PHONICS_ASSET}?v=${KIDS_PHONICS_ASSET_VERSION}`;
  return cacheBuster ? `${base}&_=${cacheBuster}` : base;
}

// 已开发 p01–p06 六课；p07–p24 在 JSON 里是 outline，不在本批范围。
export const BATCH_LESSON_IDS = ["p01", "p02", "p03", "p04", "p05", "p06"];

const EIGHT_STAGES = [
  "objectives",
  "terminology",
  "pronunciationGuide",
  "examples",
  "blending",
  "listening",
  "practice",
  "review",
];

// 进度结构：{ [lessonId]: { done: bool, correct: number, total: number, t: timestamp } }
function normalizeLesson(raw) {
  const correct = Number(raw?.correct);
  const total = Number(raw?.total);
  return {
    done: raw?.done === true,
    correct: Number.isFinite(correct) ? Math.max(0, correct) : 0,
    total: Number.isFinite(total) ? Math.max(0, total) : 0,
    t: Number.isFinite(Number(raw?.t)) ? Math.max(0, Number(raw?.t)) : 0,
  };
}

export function normalizePhonicsProgress(value) {
  const raw =
    value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const out = {};
  for (const id of BATCH_LESSON_IDS) {
    if (raw[id]) out[id] = normalizeLesson(raw[id]);
  }
  return out;
}

let progressCache = null;

subscribeStorage(({ key, external }) => {
  if (external && (key === KIDS_PHONICS_PROGRESS_KEY || key === null))
    progressCache = null;
});

export function invalidatePhonicsProgressCache() {
  progressCache = null;
}

export function getPhonicsProgress() {
  if (!progressCache) {
    progressCache = normalizePhonicsProgress(
      readStoredJson(KIDS_PHONICS_PROGRESS_KEY, {}),
    );
  }
  return progressCache;
}

export function isLessonDone(id) {
  return getPhonicsProgress()[id]?.done === true;
}

export function getPhonicsSummary() {
  const all = getPhonicsProgress();
  const done = BATCH_LESSON_IDS.filter((id) => all[id]?.done).length;
  return {
    done,
    total: BATCH_LESSON_IDS.length,
    remaining: BATCH_LESSON_IDS.length - done,
  };
}

// 完成一课：记录答题正确数与总数。correct/total 由控制器在练习结束时汇总。
export function completeLesson(id, { correct = 0, total = 0 } = {}, now = Date.now()) {
  if (!BATCH_LESSON_IDS.includes(id)) return false;
  const all = getPhonicsProgress();
  const prev = all[id] || normalizeLesson(null);
  all[id] = {
    done: true,
    correct: Number.isFinite(Number(correct)) ? Math.max(0, Number(correct)) : 0,
    total: Number.isFinite(Number(total)) ? Math.max(0, Number(total)) : 0,
    t: now,
  };
  const ok = writeStoredJson(KIDS_PHONICS_PROGRESS_KEY, all);
  if (!ok) progressCache = null;
  return ok;
}

// 归一化数据：保留原教学内容字段，只取已开发的六课，不改写任何教学文本。
function normalizeLessonData(raw) {
  if (!raw || typeof raw !== "object") return null;
  const stages = {};
  for (const key of EIGHT_STAGES) {
    if (raw[key] !== undefined) stages[key] = raw[key];
  }
  return {
    id: String(raw.id || ""),
    title: String(raw.title || ""),
    titleZh: String(raw.titleZh || ""),
    accent: String(raw.accent || ""),
    ...stages,
    reward: raw.reward || null,
    hardAndSoft: raw.hardAndSoft || null,
  };
}

export function normalizePhonics(data) {
  const rawLessons = Array.isArray(data?.detailed_lessons)
    ? data.detailed_lessons
    : [];
  const lessons = [];
  for (const raw of rawLessons) {
    if (!BATCH_LESSON_IDS.includes(raw?.id)) continue;
    const lesson = normalizeLessonData(raw);
    if (lesson && EIGHT_STAGES.every((k) => lesson[k] !== undefined))
      lessons.push(lesson);
  }
  // 按 BATCH_LESSON_IDS 固定顺序，不依赖 JSON 顺序。
  lessons.sort(
    (a, b) =>
      BATCH_LESSON_IDS.indexOf(a.id) - BATCH_LESSON_IDS.indexOf(b.id),
  );
  return {
    meta: data?.meta && typeof data.meta === "object" ? data.meta : {},
    lessons,
  };
}

let phonicsPromise = null;
let phonicsCache = null;

function isCompletePhonics(normalized) {
  return normalized.lessons.length === BATCH_LESSON_IDS.length;
}

// 加载已开发课程：第一次用带版本号的地址；若拿到的是旧缓存/残缺数据或加载失败，
// 再用带唯一参数的地址 + no-store 强制回源重试一次，避免静默失败。
export function loadKidsPhonics({ reload = false } = {}) {
  if (phonicsCache && !reload) return Promise.resolve(phonicsCache);
  if (!phonicsPromise) {
    phonicsPromise = (async () => {
      let partial = null;
      for (const attempt of [
        { url: phonicsAssetUrl(), options: {} },
        {
          url: phonicsAssetUrl(Date.now()),
          options: { init: { cache: "no-store" }, policy: { retries: 0 } },
        },
      ]) {
        const data = await loadJsonAsset(attempt.url, null, attempt.options);
        const normalized = normalizePhonics(data);
        if (isCompletePhonics(normalized)) {
          phonicsCache = normalized;
          return phonicsCache;
        }
        if (!partial && normalized.lessons.length) partial = normalized;
      }
      // 两次都拿不到完整六课：不缓存残缺结果，返回已拿到的部分数据（可能为 null），
      // 由页面层提示重试，下一次调用会重新走完整加载流程。
      phonicsPromise = null;
      return partial;
    })();
  }
  return phonicsPromise;
}

// 课程列表视图：标题 + 完成状态，供入口页展示。
export function getLessonList(lessons = []) {
  const progress = getPhonicsProgress();
  return lessons.map((lesson) => ({
    id: lesson.id,
    title: lesson.title,
    titleZh: lesson.titleZh,
    done: progress[lesson.id]?.done === true,
  }));
}
