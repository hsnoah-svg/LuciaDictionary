import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map();
vi.mock("./storage.js", () => ({
  readStoredJson: (key, fallback) =>
    store.has(key) ? JSON.parse(JSON.stringify(store.get(key))) : fallback,
  writeStoredJson: (key, value) => {
    store.set(key, JSON.parse(JSON.stringify(value)));
    return true;
  },
  subscribeStorage: () => () => {},
  loadJsonAsset: async () => null,
}));

const VOCAB = {
  words: [
    { word: "red", meaning: "红色（的）", category: "颜色", exampleZh: "我的风筝是红色的。" },
    { word: "blue", meaning: "蓝色（的）", category: "颜色", exampleZh: "天空是蓝色的。" },
    { word: "yellow", meaning: "黄色（的）", category: "颜色", exampleZh: "香蕉是黄色的。" },
    { word: "green", meaning: "绿色（的）", category: "颜色", exampleZh: "草是绿色的。" },
    { word: "cat", meaning: "猫", category: "动物", exampleZh: "这只猫很好。" },
    { word: "dog", meaning: "狗", category: "动物", exampleZh: "这只狗很好。" },
    { word: "bird", meaning: "鸟", category: "动物", exampleZh: "那只鸟在飞。" },
    { word: "fish", meaning: "鱼", category: "动物", exampleZh: "那条鱼在游。" },
  ],
};

const PHONICS = {
  lessons: [
    {
      id: "p01",
      titleZh: "字母 A a：短音 /æ/",
      examples: [
        { word: "ant", phonemes: ["/æ/", "/n/", "/t/"], note: "ant 拼读说明" },
        { word: "cat", phonemes: ["/k/", "/æ/", "/t/"], note: "cat 拼读说明" },
      ],
      listening: {
        prompt: "听一听，哪个单词里有短音 /æ/？",
        options: ["cat", "pen", "dog"],
        answer: "cat",
        explainRight: "cat 里的 a 发 /æ/。",
        explainWrong: "pen 里的 e 发 /ɛ/。",
      },
      practice: [
        {
          prompt: "选出你听到的音对应的字母",
          options: ["A a", "E e", "O o"],
          answer: "A a",
        },
      ],
    },
    {
      id: "p02",
      practice: [
        {
          prompt: "选出以 /b/ 开头的单词",
          options: ["bus", "dog", "egg"],
          answer: "bus",
        },
      ],
    },
    {
      id: "p03",
      listening: {
        prompt: "听一听，哪个单词以硬音 /k/ 开头？",
        options: ["cup", "sun", "red"],
        answer: "cup",
        explainRight: "cup 开头是硬音 /k/。",
        explainWrong: "sun 开头是 /s/。",
      },
    },
  ],
};

vi.mock("./kids-vocab.js", () => ({
  loadKidsVocab: async () => VOCAB,
}));
vi.mock("./kids-phonics.js", () => ({
  loadKidsPhonics: async () => PHONICS,
}));

import {
  GAME_LEVELS,
  KIDS_GAME_PROGRESS_KEY,
  buildLevels,
  completeGameLevel,
  getGameProgress,
  getGameSummary,
  invalidateGameProgressCache,
  normalizeGameProgress,
  starsFor,
} from "./kids-game.js";

beforeEach(() => {
  store.clear();
  invalidateGameProgressCache();
});

describe("kids-game 数据层", () => {
  it("三关只来自 v0.4 词库与 p01-p03 拼读课", () => {
    const levels = buildLevels(VOCAB, PHONICS);
    expect(levels.map((l) => l.id)).toEqual(["g1", "g2", "g3"]);
    expect(levels[0].source).toBe("vocab");
    expect(levels[1].source).toBe("phonics");
    expect(levels[2].source).toBe("vocab");
    expect(levels.every((l) => l.questions.length >= 2)).toBe(true);
    expect(GAME_LEVELS).toHaveLength(3);
  });

  it("词义选择题的正确答案必须出现在选项里", () => {
    const levels = buildLevels(VOCAB, PHONICS);
    const q = levels[0].questions[0];
    expect(q.type).toBe("choice");
    expect(q.options.map((o) => o.value)).toContain(q.answer);
    expect(q.answer).toBe("红色（的）");
    expect(q.hint).toContain("风筝");
  });

  it("听音题给出播放文本且答案唯一", () => {
    const levels = buildLevels(VOCAB, PHONICS);
    const q = levels[0].questions[1];
    expect(q.type).toBe("listen");
    expect(q.speakText).toBe("blue");
    expect(new Set(q.options.map((o) => o.value)).size).toBe(q.options.length);
    expect(q.options.map((o) => o.value)).toContain(q.answer);
  });

  it("拼读关包含听音、字母发音匹配与简单拼读", () => {
    const levels = buildLevels(VOCAB, PHONICS);
    const types = levels[1].questions.map((q) => q.type);
    expect(types).toContain("listen");
    expect(types).toContain("match");
    expect(types).toContain("blend");
    const blend = levels[1].questions.find((q) => q.type === "blend");
    expect(blend.prompt).toContain("/k/ + /æ/ + /t/");
    expect(blend.answer).toBe("cat");
  });

  it("进度归一化只保留已知关卡并过滤非法数字", () => {
    const out = normalizeGameProgress({
      g1: { done: true, score: "2", total: 4, stars: "99", t: "oops" },
      unknown: { done: true },
    });
    expect(Object.keys(out)).toEqual(["g1"]);
    expect(out.g1).toEqual({ done: true, score: 2, total: 4, stars: 3, t: 0 });
  });

  it("星星按答对比例计算", () => {
    expect(starsFor(4, 4)).toBe(3);
    expect(starsFor(2, 4)).toBe(2);
    expect(starsFor(1, 4)).toBe(1);
    expect(starsFor(0, 0)).toBe(0);
  });

  it("完成关卡写入本地进度且重玩保留更好成绩", () => {
    expect(completeGameLevel("g1", { score: 3, total: 4 })).toBe(true);
    completeGameLevel("g1", { score: 1, total: 4 });
    expect(getGameProgress().g1.score).toBe(3);
    expect(getGameProgress().g1.done).toBe(true);
    expect(store.get(KIDS_GAME_PROGRESS_KEY).g1.stars).toBe(2);
    expect(getGameSummary()).toEqual({ done: 1, total: 3, stars: 2 });
  });

  it("未知关卡不能写入进度", () => {
    expect(completeGameLevel("p99", { score: 9, total: 9 })).toBe(false);
    expect(store.has(KIDS_GAME_PROGRESS_KEY)).toBe(false);
  });
});
