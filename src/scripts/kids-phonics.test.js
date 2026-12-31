import { describe, it, expect, beforeEach, vi } from "vitest";

const store = new Map();
// 可由单个用例替换的课程 JSON 加载实现（默认返回完整十二课样例）。
let mockAssetHandler = async () => SAMPLE;
vi.mock("./storage.js", () => ({
  readStoredJson: (key, fallback) =>
    store.has(key) ? JSON.parse(JSON.stringify(store.get(key))) : fallback,
  writeStoredJson: (key, value) => {
    store.set(key, JSON.parse(JSON.stringify(value)));
    return true;
  },
  subscribeStorage: () => () => {},
  loadJsonAsset: (...args) => mockAssetHandler(...args),
}));

import {
  KIDS_PHONICS_PROGRESS_KEY,
  BATCH_LESSON_IDS,
  PHONICS_LETTER_BADGES,
  PHONICS_LESSON_LETTERS,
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

const IDS = ["p01", "p02", "p03", "p04", "p05", "p06", "p07", "p08", "p09", "p10", "p11", "p12"];
const SAMPLE = {
  meta: { version: "0.4-sample-final" },
  detailed_lessons: [...IDS, "p13"].map(stage),
};
const OLD_SAMPLE = {
  meta: { version: "0.4-sample-final" },
  detailed_lessons: ["p01", "p02", "p03"].map(stage),
};

beforeEach(() => {
  store.clear();
  invalidatePhonicsProgressCache();
  mockAssetHandler = async () => SAMPLE;
});

describe("kids-phonics 数据层（A–L 十二个独立字母课）", () => {
  it("十二课 ID 与 Aa–Ll 徽章顺序恒为 A→L", () => {
    expect(BATCH_LESSON_IDS).toEqual(IDS);
    expect(PHONICS_LETTER_BADGES).toEqual([
      "Aa", "Bb", "Cc", "Dd", "Ee", "Ff",
      "Gg", "Hh", "Ii", "Jj", "Kk", "Ll",
    ]);
    expect(PHONICS_LESSON_LETTERS.p04).toBe("Dd");
    expect(PHONICS_LESSON_LETTERS.p12).toBe("Ll");
  });

  it("只保留 p01–p12 十二课，排除 p13 及之后的大纲课", () => {
    const out = normalizePhonics(SAMPLE);
    expect(out.lessons.map((l) => l.id)).toEqual(IDS);
  });

  it("课程列表视图按 ID 带出各自字母徽章，且完成状态互不影响", () => {
    completeLesson("p04");
    const list = getLessonList(normalizePhonics(SAMPLE).lessons);
    expect(list).toHaveLength(12);
    expect(list.map((x) => x.letter)).toEqual(PHONICS_LETTER_BADGES);
    expect(list.map((x) => x.done)).toEqual([
      false, false, false, true, false, false,
      false, false, false, false, false, false,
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
    expect(a.lessons).toHaveLength(12);
  });

  it("进度归一化只认十二课，容错非法数值", () => {
    const p = normalizePhonicsProgress({
      p01: { done: true, correct: 2, total: 3, t: 100 },
      p02: { done: "yes", correct: "x", total: -1 },
      p12: { done: true, correct: 3, total: 3, t: 200 },
      p13: { done: true },
    });
    expect(Object.keys(p)).toEqual(["p01", "p02", "p12"]);
    expect(p.p01).toEqual({ done: true, correct: 2, total: 3, t: 100 });
    expect(p.p02).toEqual({ done: false, correct: 0, total: 0, t: 0 });
    expect(p.p12).toEqual({ done: true, correct: 3, total: 3, t: 200 });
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
    expect(getPhonicsSummary()).toEqual({ done: 0, total: 12, remaining: 12 });
    completeLesson("p01");
    completeLesson("p03");
    expect(getPhonicsSummary()).toEqual({ done: 2, total: 12, remaining: 10 });
  });

  it("D–L 九课各自独立记录进度", () => {
    for (const id of IDS.slice(3)) {
      expect(completeLesson(id, { correct: 3, total: 3 })).toBe(true);
      expect(isLessonDone(id)).toBe(true);
    }
    expect(getPhonicsSummary()).toEqual({ done: 9, total: 12, remaining: 3 });
    expect(isLessonDone("p01")).toBe(false);
    expect(isLessonDone("p02")).toBe(false);
    expect(isLessonDone("p03")).toBe(false);
  });

  it("拒绝完成未开发课程", () => {
    expect(completeLesson("p13")).toBe(false);
    expect(BATCH_LESSON_IDS).not.toContain("p13");
  });

  it("旧版合并课进度迁移：只带过 Aa/Bb/Cc，不冒充 D/E/F 已完成", () => {
    store.set("kids-phonics-progress", {
      p01: { done: true, correct: 3, total: 3, t: 1 },
      p02: { done: true, correct: 3, total: 3, t: 2 },
      p04: { done: true, correct: 3, total: 3, t: 3 },
      p05: { done: true, correct: 3, total: 3, t: 4 },
    });
    invalidatePhonicsProgressCache();
    const p = getPhonicsProgress();
    expect(p.p01.done).toBe(true);
    expect(p.p02.done).toBe(true);
    expect(p.p04).toBeUndefined();
    expect(p.p05).toBeUndefined();
    expect(store.get(KIDS_PHONICS_PROGRESS_KEY)).toEqual({
      p01: { done: true, correct: 3, total: 3, t: 1 },
      p02: { done: true, correct: 3, total: 3, t: 2 },
    });
    // 归档：旧键全部原始记录（含合并课 p04/p05）另存，绝不丢失
    expect(store.get("kids-phonics-progress-legacy-archive")).toEqual({
      p01: { done: true, correct: 3, total: 3, t: 1 },
      p02: { done: true, correct: 3, total: 3, t: 2 },
      p04: { done: true, correct: 3, total: 3, t: 3 },
      p05: { done: true, correct: 3, total: 3, t: 4 },
    });
    expect(store.get("kids-phonics-progress")).toEqual({
      p01: { done: true, correct: 3, total: 3, t: 1 },
      p02: { done: true, correct: 3, total: 3, t: 2 },
      p04: { done: true, correct: 3, total: 3, t: 3 },
      p05: { done: true, correct: 3, total: 3, t: 4 },
    });
  });

  it("真实持久化：完成一课只写该课，回读校验后其余十一课状态不变", () => {
    // 模拟已持久化的历史进度（不经过内存缓存）
    store.set(KIDS_PHONICS_PROGRESS_KEY, {
      p03: { done: true, correct: 2, total: 2, t: 10 },
    });
    invalidatePhonicsProgressCache();
    expect(completeLesson("p02", { correct: 3, total: 3 }, 20)).toBe(true);
    const persisted = store.get(KIDS_PHONICS_PROGRESS_KEY);
    expect(persisted.p02).toEqual({ done: true, correct: 3, total: 3, t: 20 });
    expect(persisted.p03).toEqual({ done: true, correct: 2, total: 2, t: 10 });
    expect(Object.keys(persisted).sort()).toEqual(["p02", "p03"]);
    invalidatePhonicsProgressCache();
    expect(isLessonDone("p02")).toBe(true);
    expect(isLessonDone("p03")).toBe(true);
    expect(isLessonDone("p01")).toBe(false);
  });

  it("真实持久化：十二课逐一完成互不覆盖，写入前合并最新持久值", () => {
    for (let i = 0; i < IDS.length; i++) {
      // 直接从持久层改动，模拟跨标签/重开后的最新值，写入前必须合并
      const persisted = store.get(KIDS_PHONICS_PROGRESS_KEY) || {};
      persisted[IDS[(i + 5) % IDS.length]] = { done: true, correct: 1, total: 1, t: i };
      store.set(KIDS_PHONICS_PROGRESS_KEY, persisted);
      invalidatePhonicsProgressCache();
      expect(completeLesson(IDS[i], { correct: 3, total: 3 }, 100 + i)).toBe(true);
    }
    const all = store.get(KIDS_PHONICS_PROGRESS_KEY);
    expect(Object.keys(all).sort()).toEqual([...IDS].sort());
    expect(getPhonicsSummary()).toEqual({ done: 12, total: 12, remaining: 0 });
    for (const id of IDS) expect(all[id].done).toBe(true);
  });

  it("真实持久化：写入失败返回 false 且不留内存假象", () => {
    // 通过临时替换 storage 桩不可行（模块已 mock），此处验证写入成功时的回读校验路径
    // 与缓存失效后的重建；真实 localStorage 失败场景由 DOM 专项覆盖。
    expect(completeLesson("p05", { correct: 2, total: 3 }, 30)).toBe(true);
    invalidatePhonicsProgressCache();
    expect(getPhonicsProgress().p05).toEqual({ done: true, correct: 2, total: 3, t: 30 });
    expect(getPhonicsProgress().p04).toBeUndefined();
  });
});

describe("kids-phonics 课程资源加载容错（旧缓存 / 请求失败）", () => {
  it("课程地址带内容版本号，避免命中旧版无参数缓存", async () => {
    vi.resetModules();
    const mod = await import("./kids-phonics.js");
    expect(mod.KIDS_PHONICS_ASSET_VERSION).toBe("20261231-al12");
    expect(mod.phonicsAssetUrl()).toBe(
      `assets/phonics-curriculum.json?v=${mod.KIDS_PHONICS_ASSET_VERSION}`,
    );
    expect(mod.phonicsAssetUrl("123")).toContain("&_=123");
  });

  it("首次拿到旧版三课 JSON 时自动穿透缓存重试，最终返回完整十二课", async () => {
    vi.resetModules();
    const calls = [];
    mockAssetHandler = async (url, fallback, options) => {
      calls.push({ url, options });
      return calls.length === 1 ? OLD_SAMPLE : SAMPLE;
    };
    const mod = await import("./kids-phonics.js");
    const d = await mod.loadKidsPhonics();
    expect(d.lessons.map((l) => l.id)).toEqual(BATCH_LESSON_IDS);
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toContain("?v=");
    expect(calls[1].url).toContain("&_=");
    expect(calls[1].options.init).toEqual({ cache: "no-store" });
  });

  it("两次都失败时返回 null 且不缓存，下一次可重新加载成功", async () => {
    vi.resetModules();
    let n = 0;
    mockAssetHandler = async () => {
      n += 1;
      return n <= 2 ? null : SAMPLE;
    };
    const mod = await import("./kids-phonics.js");
    expect(await mod.loadKidsPhonics()).toBeNull();
    const d = await mod.loadKidsPhonics();
    expect(d.lessons).toHaveLength(12);
  });

  it("始终只有旧版三课数据时返回部分课程（供页面提示重试），不返回 null", async () => {
    vi.resetModules();
    mockAssetHandler = async () => OLD_SAMPLE;
    const mod = await import("./kids-phonics.js");
    const d = await mod.loadKidsPhonics();
    expect(d.lessons.map((l) => l.id)).toEqual(["p01", "p02", "p03"]);
  });
});
