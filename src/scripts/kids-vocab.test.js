import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  ALL,
  LEVELS,
  filterWords,
  getCategories,
  getVocabProgress,
  getVocabProgressSummary,
  invalidateVocabProgressCache,
  normalizeProgress,
  normalizeVocab,
  recordVocabActivity,
  KIDS_VOCAB_PROGRESS_KEY,
} from "./kids-vocab.js";

const mockStore = new Map();
const storage = {
  getItem: (k) => (mockStore.has(k) ? mockStore.get(k) : null),
  setItem: (k, v) => mockStore.set(k, String(v)),
  removeItem: (k) => mockStore.delete(k),
};

vi.stubGlobal("localStorage", storage);

function sampleWords() {
  return [
    { word: "Red", phonetic: "/rɛd/", pos: "adj.", meaning: "红色", level: "G1-2", category: "颜色", example: "My kite is red.", exampleZh: "我的风筝是红色的。" },
    { word: "blue", phonetic: "/bluː/", pos: "adj.", meaning: "蓝色", level: "G1-2", category: "颜色", example: "The sky is blue.", exampleZh: "天空是蓝色的。" },
    { word: "dog", phonetic: "/dɔːɡ/", pos: "n.", meaning: "狗", level: "G3-4", category: "动物", example: "My dog can run.", exampleZh: "我的狗会跑。" },
    { word: "friend", phonetic: "/frɛnd/", pos: "n.", meaning: "朋友", level: "G5-6", category: "人物与关系", example: "He is my friend.", exampleZh: "他是我的朋友。" },
  ];
}

describe("normalizeVocab", () => {
  it("小写化单词、去重、过滤空词，并保留 v0.4 字段", () => {
    const words = [
      ...sampleWords(),
      { word: "red", meaning: "重复" },
      { word: "  ", meaning: "空" },
    ];
    const result = normalizeVocab({ meta: { version: "0.4-sample-final" }, words });
    expect(result.words).toHaveLength(4);
    expect(result.words[0].word).toBe("red");
    expect(result.words[0].phonetic).toBe("/rɛd/");
    expect(result.words[0].example).toBe("My kite is red.");
    expect(result.meta.version).toBe("0.4-sample-final");
  });

  it("缺少 level 时回退到 G3-4，字段缺失时提供空串", () => {
    const result = normalizeVocab({ words: [{ word: "test" }] });
    expect(result.words[0].level).toBe("G3-4");
    expect(result.words[0].category).toBe("其他");
    expect(result.words[0].phonetic).toBe("");
  });
});

describe("filterWords / getCategories", () => {
  const words = normalizeVocab({ words: sampleWords() }).words;

  it("按年级筛选", () => {
    expect(filterWords(words, { level: "G1-2" }).map((w) => w.word)).toEqual([
      "red",
      "blue",
    ]);
    expect(filterWords(words, { level: "G5-6" }).map((w) => w.word)).toEqual([
      "friend",
    ]);
  });

  it("按分类筛选", () => {
    expect(filterWords(words, { category: "颜色" })).toHaveLength(2);
    expect(filterWords(words, { category: "动物" })).toHaveLength(1);
  });

  it("年级与分类可叠加", () => {
    expect(
      filterWords(words, { level: "G1-2", category: "颜色" }),
    ).toHaveLength(2);
    expect(
      filterWords(words, { level: "G3-4", category: "颜色" }),
    ).toHaveLength(0);
  });

  it("ALL 表示不筛选", () => {
    expect(filterWords(words, { level: ALL, category: ALL })).toHaveLength(4);
    expect(LEVELS).toEqual(["G1-2", "G3-4", "G5-6"]);
  });

  it("分类列表带数量且按数量降序", () => {
    const cats = getCategories(words);
    expect(cats[0]).toEqual({ category: "颜色", count: 2 });
    expect(cats).toHaveLength(3);
  });
});

describe("学习进度（本地保存，仅词级状态）", () => {
  beforeEach(() => {
    mockStore.clear();
    invalidateVocabProgressCache();
  });

  it("normalizeProgress 过滤非法键与负数", () => {
    const p = normalizeProgress({
      Red: { s: 2, l: 1, t: 100 },
      "  ": { s: 9 },
      bad: { s: -3, l: "x", t: -1 },
    });
    expect(Object.keys(p)).toEqual(["red", "bad"]);
    expect(p.red).toEqual({ s: 2, l: 1, t: 100 });
    // 非法数值被规整为 0，非法键（空白）被过滤
    expect(p.bad).toEqual({ s: 0, l: 0, t: 0 });
  });

  it("记录发音与收藏，返回最新进度", () => {
    expect(recordVocabActivity("Red", "speak", 1000)).toBe(true);
    expect(recordVocabActivity("red", "speak", 2000)).toBe(true);
    expect(recordVocabActivity("red", "star", 3000)).toBe(true);
    const p = getVocabProgress();
    expect(p.red).toEqual({ s: 2, l: 1, t: 3000 });
  });

  it("非法 kind 或空词不写入", () => {
    expect(recordVocabActivity("", "speak")).toBe(false);
    expect(recordVocabActivity("red", "click")).toBe(false);
  });

  it("汇总已学词数、发音次数、收藏次数", () => {
    recordVocabActivity("red", "speak", 1);
    recordVocabActivity("dog", "star", 2);
    recordVocabActivity("dog", "speak", 3);
    const summary = getVocabProgressSummary();
    expect(summary).toEqual({ learned: 2, speaks: 2, stars: 1 });
  });

  it("进度写入 localStorage 指定 key", () => {
    recordVocabActivity("apple", "speak", 42);
    expect(mockStore.has(KIDS_VOCAB_PROGRESS_KEY)).toBe(true);
    expect(JSON.parse(mockStore.get(KIDS_VOCAB_PROGRESS_KEY)).apple.s).toBe(1);
  });
});
