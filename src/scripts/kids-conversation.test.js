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
  loadJsonAsset: async () => SAMPLE,
}));

const SAMPLE = {
  meta: { version: "0.4-sample-final" },
  detailed_topics: [
    {
      id: "t01",
      title: "Introducing Myself",
      titleZh: "自我介绍",
      scene: "新学期的第一天",
      rolePlay: { roles: ["小朋友A（莉莉）", "小朋友B（汤姆）"] },
      dialogue: [
        { speaker: "A", en: "Hi! I'm Lily. What's your name?", cn: "嗨！我叫莉莉。你叫什么名字？" },
        { speaker: "B", en: "My name's Tom. Nice to meet you!", cn: "我叫汤姆。很高兴认识你！" },
      ],
      keyExpressions: [{ en: "What's your name?", cn: "你叫什么名字？", tip: "口语里常把 What is 缩读成 What's" }],
    },
    {
      id: "t05",
      title: "At the Restaurant",
      titleZh: "在餐厅",
      scene: "周末和妈妈在餐厅吃饭",
      rolePlay: { roles: ["小朋友（顾客）", "服务员", "妈妈"] },
      dialogue: [
        { speaker: "Waiter", en: "Hello! What would you like to eat?", cn: "你好！你们想吃点什么？" },
        { speaker: "Kid", en: "I'd like a hamburger and some milk, please.", cn: "我想要一个汉堡和一些牛奶，谢谢。" },
      ],
      keyExpressions: [{ en: "I'd like ..., please.", cn: "我想要……，谢谢。", tip: "I'd like 比 I want 更礼貌" }],
    },
    {
      id: "t02",
      title: "My Family",
      dialogue: [{ speaker: "A", en: "Skip", cn: "跳过" }],
    },
  ],
};

import {
  CONVERSATION_PROGRESS_KEY,
  completeConversation,
  getConversationSummary,
  getSpeakerLabel,
  getTopicProgress,
  invalidateConversationProgressCache,
  isConversationDone,
  loadConversations,
  normalizeConversations,
  normalizeConversationProgress,
  toggleConversationMark,
} from "./kids-conversation.js";

beforeEach(() => {
  store.clear();
  invalidateConversationProgressCache();
});

describe("kids-conversation 数据层", () => {
  it("只启用 t01 / t05 两个完整对话主题", async () => {
    const out = normalizeConversations(SAMPLE);
    expect(out.topics.map((t) => t.id)).toEqual(["t01", "t05"]);
    expect(out.topics[0].dialogue[0].en).toBe("Hi! I'm Lily. What's your name?");
    expect(out.topics[1].dialogue[1].en).toBe("I'd like a hamburger and some milk, please.");
    const loaded = await loadConversations();
    expect(loaded.topics).toHaveLength(2);
  });

  it("逐字保留 v0.4 对话与重点句，不自行改写", () => {
    const out = normalizeConversations(SAMPLE);
    const t05 = out.topics[1];
    expect(t05.dialogue.map((line) => line.en)).toEqual([
      "Hello! What would you like to eat?",
      "I'd like a hamburger and some milk, please.",
    ]);
    expect(t05.keyExpressions[0].tip).toBe("I'd like 比 I want 更礼貌");
  });

  it("按角色展示说话人", () => {
    const out = normalizeConversations(SAMPLE);
    expect(getSpeakerLabel(out.topics[0], "A")).toBe("小朋友A（莉莉）");
    expect(getSpeakerLabel(out.topics[1], "Waiter")).toBe("服务员");
    expect(getSpeakerLabel(out.topics[1], "Kid")).toBe("小朋友（顾客）");
  });

  it("收藏与已学标记可切换并写入本地", () => {
    expect(toggleConversationMark("t01", "l0", "learned")).toBe(true);
    expect(toggleConversationMark("t01", "k0", "favorites")).toBe(true);
    expect(getTopicProgress("t01").learned).toEqual(["l0"]);
    expect(getTopicProgress("t01").favorites).toEqual(["k0"]);
    toggleConversationMark("t01", "l0", "learned");
    expect(getTopicProgress("t01").learned).toEqual([]);
    expect(store.get(CONVERSATION_PROGRESS_KEY).t01.favorites).toEqual(["k0"]);
  });

  it("非法标记键不会污染进度", () => {
    expect(toggleConversationMark("t01", "bad", "learned")).toBe(false);
    expect(toggleConversationMark("t09", "l0", "learned")).toBe(false);
    expect(store.has(CONVERSATION_PROGRESS_KEY)).toBe(false);
  });

  it("完成情景后记录状态，刷新后仍可读", () => {
    toggleConversationMark("t05", "l0", "learned");
    expect(completeConversation("t05")).toBe(true);
    expect(isConversationDone("t05")).toBe(true);
    invalidateConversationProgressCache();
    expect(isConversationDone("t05")).toBe(true);
    expect(getTopicProgress("t05").learned).toEqual(["l0"]);
    expect(getConversationSummary()).toEqual({ done: 1, total: 2 });
  });

  it("进度归一化过滤非法主题与标记", () => {
    const out = normalizeConversationProgress({
      t01: { done: true, learned: ["l0", "oops", 3], favorites: "bad", t: 12 },
      t08: { done: true },
    });
    expect(Object.keys(out)).toEqual(["t01"]);
    expect(out.t01).toEqual({ done: true, learned: ["l0"], favorites: [], t: 12 });
  });
});
