import { describe, it, expect, beforeEach, vi } from "vitest";

const store = new Map();
vi.mock("./storage.js", () => ({
  readStoredJson: (key, fallback) =>
    store.has(key) ? JSON.parse(JSON.stringify(store.get(key))) : fallback,
  writeStoredJson: (key, value) => {
    store.set(key, JSON.parse(JSON.stringify(value)));
    return true;
  },
  subscribeStorage: () => () => {},
  loadJsonAsset: async () => SAMPLE,
}));

import {
  KIDS_PHONICS_PROGRESS_KEY,
  BATCH_LESSON_IDS,
  normalizePhonics,
  normalizePhonicsProgress,
  getPhonicsProgress,
  getPhonicsSummary,
  isLessonDone,
  completeLesson,
  getLessonList,
  loadKidsPhonics,
  invalidatePhonicsProgressCache,
} from "./kids-phonics.js";

const stage = (id) => ({
  id,
  title: `Letter ${id}`,
  titleZh: `字母 ${id}`,
  accent: "美式发音（General American）",
  objectives: ["目标"],
  terminology: ["术语"],
  pronunciationGuide: { letterName: "名称", letterSound: "字母音" },
  examples: [{ word: "cat", phonetic: "/kæt/", cn: "猫" }],
  blending: { concept: "连读", steps: [{ letters: "c", sound: "/k/" }] },
  listening: { prompt: "听", options: ["cat", "pen"], answer: "cat" },
  practice: [{ type: "听音选词", prompt: "选", options: ["cat"], answer: "cat" }],
  review: ["复习"],
  reward: { stars: 3, badge: "字母小达人" },
});

const SAMPLE = {
  meta: { version: "0.4-sample-final" },
  detailed_lessons: [
    stage("p01"),
    stage("p02"),
    stage("p03"),
    stage("p04"),
    stage("p05"),
    stage("p06"),
    stage("p07"),
  ],
};

beforeEach(() => {
  store.clear();
  invalidatePhonicsProgressCache();
});

describe("kids-phonics 数据层", () => {
  it("只保留 p01–p06 六课，排除 p07 及之后的大纲课", () => {
    const out = normalizePhonics(SAMPLE);
    expect(out.lessons.map((l) => l.id)).toEqual([
      "p01",
      "p02",
      "p03",
      "p04",
      "p05",
      "p06",
    ]);
  });

  it("保留八大教学环节与 C 课硬软音字段", () => {
    const withHard = {
      ...SAMPLE,
      detailed_lessons: SAMPLE.detailed_lessons.map((l) =>
        l.id === "p03" ? { ...l, hardAndSoft: { hard: {}, soft: {} } } : l,
      ),
    };
    const p03 = normalizePhonics(withHard).lessons.find((l) => l.id === "p03");
    for (const k of [
      "objectives", "terminology", "pronunciationGuide", "examples",
      "blending", "listening", "practice", "review",
    ]) expect(p03[k]).toBeDefined();
    expect(p03.hardAndSoft).toBeDefined();
  });

  it("缺任一环节的课程被过滤，不会展示残缺课", () => {
    const broken = {
      detailed_lessons: [{ ...stage("p01"), review: undefined }],
    };
    expect(normalizePhonics(broken).lessons).toHaveLength(0);
  });

  it("loadKidsPhonics 异步加载并缓存", async () => {
    const a = await loadKidsPhonics();
    const b = await loadKidsPhonics();
    expect(a).toBe(b);
    expect(a.lessons).toHaveLength(6);
  });

  it("进度归一化只认已开发六课，容错非法数值", () => {
    const p = normalizePhonicsProgress({
      p01: { done: true, correct: 2, total: 3, t: 100 },
      p02: { done: "yes", correct: "x", total: -1 },
      p04: { done: true, correct: 3, total: 3, t: 200 },
      p07: { done: true },
    });
    expect(Object.keys(p)).toEqual(["p01", "p02", "p04"]);
    expect(p.p01).toEqual({ done: true, correct: 2, total: 3, t: 100 });
    expect(p.p02).toEqual({ done: false, correct: 0, total: 0, t: 0 });
    expect(p.p04).toEqual({ done: true, correct: 3, total: 3, t: 200 });
  });

  it("完成课程写入进度并可跨读取保留", () => {
    expect(isLessonDone("p01")).toBe(false);
    expect(completeLesson("p01", { correct: 3, total: 3 })).toBe(true);
    expect(isLessonDone("p01")).toBe(true);
    expect(getPhonicsProgress().p01.correct).toBe(3);
    expect(store.has(KIDS_PHONICS_PROGRESS_KEY)).toBe(true);
    invalidatePhonicsProgressCache();
    expect(isLessonDone("p01")).toBe(true);
  });

  it("完成状态汇总与课程列表", () => {
    expect(getPhonicsSummary()).toEqual({ done: 0, total: 6, remaining: 6 });
    completeLesson("p01");
    completeLesson("p03");
    expect(getPhonicsSummary()).toEqual({ done: 2, total: 6, remaining: 4 });
    const lessons = normalizePhonics(SAMPLE).lessons;
    const list = getLessonList(lessons);
    expect(list.map((x) => x.done)).toEqual([
      true,
      false,
      true,
      false,
      false,
      false,
    ]);
  });

  it("新增课 p04–p06 可完成并记录进度", () => {
    expect(completeLesson("p05", { correct: 4, total: 4 })).toBe(true);
    expect(isLessonDone("p05")).toBe(true);
    expect(getPhonicsProgress().p05).toMatchObject({
      done: true,
      correct: 4,
      total: 4,
    });
  });

  it("拒绝完成未开发课程", () => {
    expect(completeLesson("p07")).toBe(false);
    expect(BATCH_LESSON_IDS).not.toContain("p07");
  });
});
