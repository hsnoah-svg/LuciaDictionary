import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  QUIZ_CORRECT_MARKS,
  QUIZ_WRONG_MARKS,
  quizFeedbackText,
} from "./ui.js";
import {
  commitQuizAnswer,
  isQuizAnswerCorrect,
  quizScoreText,
  quizState,
  resetQuizSession,
} from "./quiz.js";

// 用可控桩替换 recordQuizAnswer，以便模拟保存成功/失败/超时/永不返回。
// 其余 wordbook.js 导出保持真实实现。
vi.mock("./wordbook.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    recordQuizAnswer: (...args) => globalThis.__quizRecordStub(...args),
  };
});

const WORDS = ["yourself", "keep", "hands", "your", "to"];

function setStub(fn) {
  globalThis.__quizRecordStub = fn;
}

describe("BUG-04 文案池与分数文案", () => {
  it("答对池只含明确表示正确的内容，不含'继续加油！'", () => {
    expect(QUIZ_CORRECT_MARKS).toEqual(["答对啦！", "真棒！", "很好！"]);
    expect(QUIZ_CORRECT_MARKS).not.toContain("继续加油！");
    for (const r of [0, 0.3, 0.6, 0.99]) {
      expect(quizFeedbackText(true, () => r)).not.toBe("继续加油！");
    }
  });

  it("答错单独使用鼓励文案，与答对语义互斥", () => {
    expect(QUIZ_WRONG_MARKS).toContain("继续加油！");
    for (const right of QUIZ_CORRECT_MARKS) {
      expect(QUIZ_WRONG_MARKS).not.toContain(right);
    }
    expect(quizFeedbackText(false, () => 0)).toBe("继续加油！");
  });

  it("分数文案随答题即时变化", () => {
    expect(quizScoreText(0, 0)).toBe("开始答题吧");
    expect(quizScoreText(1, 1)).toBe("这次进入测验后答对 1 / 1");
    expect(quizScoreText(5, 6)).toBe("这次进入测验后答对 5 / 6");
  });
});

describe("BUG-04 同步判定与保存彻底解耦", () => {
  beforeEach(() => {
    vi.useRealTimers();
    resetQuizSession();
    setStub(() => Promise.resolve(true));
  });

  it("五个目标词的正确答案、错误答案、大小写与首尾空格", () => {
    for (const w of WORDS) expect(isQuizAnswerCorrect(w, w)).toBe(true);
    expect(isQuizAnswerCorrect("  YOURSELF  ", "yourself")).toBe(true);
    expect(isQuizAnswerCorrect(" Keep ", "keep")).toBe(true);
    expect(isQuizAnswerCorrect("hands", "keep")).toBe(false);
    expect(isQuizAnswerCorrect("", "to")).toBe(false);
  });

  it("保存永不返回时，判定/得分/反馈仍在同步栈内立即完成", () => {
    // 模拟保存被 Web Locks 挂起：Promise 永不 settle（等价于最坏 4 秒超时）
    setStub(() => new Promise(() => {}));
    const onResult = vi.fn();
    const onSaveError = vi.fn();
    const before = quizState.questionId;
    const result = commitQuizAnswer("yourself", "yourself", {
      onResult,
      onSaveError,
    });
    expect(result).toBe(true);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith(true, 1, 1);
    expect(quizState).toMatchObject({ score: 1, total: 1 });
    expect(onSaveError).not.toHaveBeenCalled();
    expect(quizState.questionId).toBe(before);
  });

  it("保存失败不改变判定/得分/反馈，只单独回调 onSaveError", async () => {
    setStub(() => Promise.reject(new Error("QuotaExceededError")));
    const onResult = vi.fn();
    const onSaveError = vi.fn();
    expect(commitQuizAnswer("keep", "keep", { onResult, onSaveError })).toBe(true);
    expect(onResult).toHaveBeenCalledWith(true, 1, 1);
    await new Promise((r) => setTimeout(r, 20));
    expect(onSaveError).toHaveBeenCalledTimes(1);
    expect(quizState).toMatchObject({ score: 1, total: 1, lastSaveOk: false });
  });

  it("保存超时不改变判定/得分/反馈", async () => {
    setStub(() => new Promise(() => {}));
    vi.useFakeTimers();
    try {
      const onResult = vi.fn();
      const onSaveError = vi.fn();
      expect(commitQuizAnswer("hands", "hands", { onResult, onSaveError })).toBe(true);
      expect(onResult).toHaveBeenCalledWith(true, 1, 1);
      await vi.advanceTimersByTimeAsync(4100);
      expect(onSaveError).toHaveBeenCalledTimes(1);
      expect(quizState).toMatchObject({ score: 1, total: 1, lastSaveOk: false });
    } finally {
      vi.useRealTimers();
    }
  });

  it("答题后切题：旧题保存异常不污染新题", async () => {
    setStub(() => Promise.reject(new Error("late failure")));
    const onSaveError = vi.fn();
    commitQuizAnswer("to", "to", { onSaveError });
    // 模拟 renderQuiz 渲染新题：questionId 递增
    quizState.questionId += 1;
    await new Promise((r) => setTimeout(r, 20));
    expect(onSaveError).not.toHaveBeenCalled();
  });

  it("快速连续完成 6 题：判定、得分、题数一致且逐题累加", () => {
    setStub(() => new Promise(() => {}));
    const results = [];
    for (let i = 0; i < 6; i++) {
      const w = WORDS[i % WORDS.length];
      const onResult = vi.fn();
      results.push(commitQuizAnswer(w, w, { onResult }));
      expect(onResult).toHaveBeenCalledWith(true, i + 1, i + 1);
    }
    expect(results).toEqual([true, true, true, true, true, true]);
    expect(quizState).toMatchObject({ score: 6, total: 6 });
    expect(quizScoreText(quizState.score, quizState.total)).toContain("6 / 6");
  });

  it("答错也同步反馈且不计分", () => {
    setStub(() => new Promise(() => {}));
    const onResult = vi.fn();
    expect(commitQuizAnswer("hands", "keep", { onResult })).toBe(false);
    expect(onResult).toHaveBeenCalledWith(false, 0, 1);
    expect(quizState).toMatchObject({ score: 0, total: 1 });
  });
});
