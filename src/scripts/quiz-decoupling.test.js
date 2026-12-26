import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  handleQuizAnswer,
  isQuizAnswerCorrect,
  quizState,
  resetQuizSession,
} from "./quiz.js";
import { getWordbook, saveWordbook } from "./wordbook.js";

const WORDS = [
  { w: "keep", m: "保持", t: 1 },
  { w: "hands", m: "手", t: 2 },
  { w: "your", m: "你的", t: 3 },
  { w: "yourself", m: "你自己", t: 4 },
  { w: "to", m: "到", t: 5 },
];

function installStorage() {
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, String(value)),
      removeItem: (key) => data.delete(key),
      clear: () => data.clear(),
    },
  });
  return data;
}

describe("BUG-03 测验答案判定与保存解耦", () => {
  beforeEach(() => {
    installStorage();
    resetQuizSession();
    saveWordbook(WORDS);
  });

  it("keep / hands / your / yourself / to 正确答案全部识别", async () => {
    for (const word of WORDS) {
      expect(isQuizAnswerCorrect(word.w, word.w)).toBe(true);
      expect(await handleQuizAnswer(word.w, word.w)).toBe(true);
    }
    expect(quizState).toMatchObject({ score: 5, total: 5, lastSaveOk: true });
  });

  it("错误答案不会被判为正确，计分与反馈一致", async () => {
    expect(await handleQuizAnswer("hands", "keep")).toBe(false);
    expect(await handleQuizAnswer("keep", "hands")).toBe(false);
    expect(quizState).toMatchObject({ score: 0, total: 2 });
    expect(getWordbook().find((w) => w.w === "keep")).toMatchObject({ wrong: 1 });
    expect(getWordbook().find((w) => w.w === "hands")).toMatchObject({ wrong: 1 });
  });

  it("大小写与首尾空格归一化不影响判定", async () => {
    expect(isQuizAnswerCorrect("  Keep ", "keep")).toBe(true);
    expect(await handleQuizAnswer(" HANDS ", "hands")).toBe(true);
    expect(quizState).toMatchObject({ score: 1, total: 1 });
  });

  it("学习记录保存失败时正确答案依然立即反馈，且单独提示", async () => {
    const store = globalThis.localStorage;
    const origSet = store.setItem;
    store.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    const onSaveError = vi.fn();
    const result = await handleQuizAnswer("keep", "keep", { onSaveError });
    expect(result).toBe(true);
    expect(quizState).toMatchObject({ score: 1, total: 1, lastSaveOk: false });
    expect(onSaveError).toHaveBeenCalledTimes(1);
    expect(onSaveError.mock.calls[0][0]).toContain("未能保存学习记录");
    store.setItem = origSet;
  });

  it("学习记录保存失败时错误答案仍判为错误", async () => {
    const store = installStorage();
    store.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    const onSaveError = vi.fn();
    expect(await handleQuizAnswer("to", "hands", { onSaveError })).toBe(false);
    expect(quizState).toMatchObject({ score: 0, total: 1, lastSaveOk: false });
    expect(onSaveError).toHaveBeenCalledTimes(1);
  });

  it("Web Locks 挂起时有超时保护，不会无限等待", async () => {
    const originalLocks = globalThis.navigator?.locks;
    Object.defineProperty(globalThis.navigator, "locks", {
      configurable: true,
      value: { request: () => new Promise(() => {}) },
    });
    vi.useFakeTimers();
    try {
      const onSaveError = vi.fn();
      const promise = handleQuizAnswer("yourself", "yourself", { onSaveError });
      // 存储锁超时后应降级完成，答题结果不受影响
      await vi.advanceTimersByTimeAsync(4100);
      const result = await promise;
      expect(result).toBe(true);
      expect(quizState).toMatchObject({ score: 1, total: 1 });
    } finally {
      vi.useRealTimers();
      if (originalLocks) {
        Object.defineProperty(globalThis.navigator, "locks", {
          configurable: true,
          value: originalLocks,
        });
      } else {
        delete globalThis.navigator.locks;
      }
    }
  });
});
