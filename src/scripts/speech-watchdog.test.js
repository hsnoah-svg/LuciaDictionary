import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SPEECH_STATUS,
  estimateSpeechDurationMs,
  getSpeechStatus,
  speak,
  stopSpeech,
} from "./speech.js";

const originalSpeechSynthesis = globalThis.speechSynthesis;
const originalUtterance = globalThis.SpeechSynthesisUtterance;

const LONG_SENTENCE =
  "Yesterday afternoon my family went to the park near our school and we played football together until the sun went down.";

function install(overrides = {}) {
  const utterances = [];
  const synth = {
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    speak: vi.fn((utterance) => {
      utterances.push(utterance);
    }),
    getVoices: vi.fn(() => [
      { name: "Samantha", lang: "en-US", localService: true },
    ]),
    addEventListener: vi.fn(),
    ...overrides,
  };
  class Utterance {
    constructor(text) {
      this.text = text;
    }
  }
  globalThis.speechSynthesis = synth;
  globalThis.SpeechSynthesisUtterance = Utterance;
  return {
    synth,
    last: () => utterances[utterances.length - 1],
    count: () => utterances.length,
  };
}

afterEach(() => {
  vi.useRealTimers();
  globalThis.speechSynthesis = originalSpeechSynthesis;
  globalThis.SpeechSynthesisUtterance = originalUtterance;
  vi.unstubAllGlobals();
});

describe("estimateSpeechDurationMs 朗读时长估算", () => {
  it("长句的估算时长大于短句，慢速语速会放大估算", () => {
    const shortMs = estimateSpeechDurationMs("cat", 1);
    const longMs = estimateSpeechDurationMs(LONG_SENTENCE, 1);
    const slowMs = estimateSpeechDurationMs(LONG_SENTENCE, 0.6);
    expect(longMs).toBeGreaterThan(shortMs);
    expect(slowMs).toBeGreaterThan(longMs);
    expect(longMs).toBeGreaterThan(5000);
  });

  it("估算值有下限和上限，不会无限等待", () => {
    expect(estimateSpeechDurationMs("", 1)).toBe(3000);
    expect(estimateSpeechDurationMs("a", 1)).toBeGreaterThanOrEqual(3000);
    const huge = estimateSpeechDurationMs(
      Array.from({ length: 400 }, () => "sentence").join(" "),
      0.6,
    );
    expect(huge).toBe(60000);
  });

  it("非法语速回落到正常语速", () => {
    expect(estimateSpeechDurationMs(LONG_SENTENCE, 0)).toBe(
      estimateSpeechDurationMs(LONG_SENTENCE, 1),
    );
    expect(estimateSpeechDurationMs(LONG_SENTENCE, Number.NaN)).toBe(
      estimateSpeechDurationMs(LONG_SENTENCE, 1),
    );
  });
});

describe("TTS 看门狗：区分未启动、正常播放与异常结束", () => {
  it("长句收到 onstart 后不会被 2.5 秒固定窗口提前取消（旧缺陷回归）", () => {
    vi.useFakeTimers();
    const { synth, last } = install();
    const onEnd = vi.fn();
    const onError = vi.fn();
    expect(speak(LONG_SENTENCE, onEnd, { onError })).toBe(true);
    // speak() 开始时会先 cancel 掉上一条语音，这里从 0 计数看门狗产生的取消。
    synth.cancel.mockClear();

    const utterance = last();
    utterance.onstart();

    // 旧实现：2.5 秒一到就会 cancel 并误报引擎失败。
    vi.advanceTimersByTime(2500);
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.PLAYING);

    // 即使超过 5 秒仍在朗读，也应保持 playing。
    vi.advanceTimersByTime(3000);
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.PLAYING);

    utterance.onend();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.IDLE);
    expect(getSpeechStatus().reason).toBe("onend");
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it("短句 onstart 后正常 onend，不触发看门狗", () => {
    vi.useFakeTimers();
    const { synth, last } = install();
    const onEnd = vi.fn();
    const onError = vi.fn();
    speak("Hello.", onEnd, { onError });
    synth.cancel.mockClear();
    const utterance = last();
    utterance.onstart();
    expect(getSpeechStatus().reason).toBe("onstart");
    vi.advanceTimersByTime(400);
    utterance.onend();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.IDLE);
    vi.advanceTimersByTime(60000);
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("没有 onstart 时在启动窗口内保持等待，超时后判定为未启动", () => {
    vi.useFakeTimers();
    const { synth } = install({ getVoices: () => [] });
    const onError = vi.fn();
    const onEnd = vi.fn();
    speak("cat", onEnd, { onError });
    synth.cancel.mockClear();

    vi.advanceTimersByTime(2400);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.NO_VOICES);
    expect(onError).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.ENGINE_ERROR);
    expect(getSpeechStatus().reason).toBe("no-start-watchdog");
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onEnd).not.toHaveBeenCalled();

    // 超时后即使迟到的 onstart 到达也不再改写状态。
    vi.advanceTimersByTime(10000);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("已启动但没有 onend 时，按文本长度等待到估算时长后才报异常结束", () => {
    vi.useFakeTimers();
    const { synth, last } = install();
    const onError = vi.fn();
    speak(LONG_SENTENCE, undefined, { onError });
    synth.cancel.mockClear();
    const utterance = last();
    utterance.onstart();

    const budget = estimateSpeechDurationMs(LONG_SENTENCE, utterance.rate);
    vi.advanceTimersByTime(budget - 1);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.PLAYING);
    expect(synth.cancel).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.ENGINE_ERROR);
    expect(getSpeechStatus().reason).toBe("no-onend-watchdog");
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("误报的 onend 未伴随 onstart 时也能正常结束", () => {
    vi.useFakeTimers();
    const { last } = install();
    const onEnd = vi.fn();
    const onError = vi.fn();
    speak("Hi", onEnd, { onError });
    last().onend();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.IDLE);
    vi.advanceTimersByTime(60000);
    expect(onError).not.toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("speak() 内同步触发 onstart 时不会退回启动看门狗", () => {
    vi.useFakeTimers();
    const { synth } = install({
      speak(utterance) {
        utterance.onstart();
      },
    });
    const onError = vi.fn();
    speak(LONG_SENTENCE, undefined, { onError });
    synth.cancel.mockClear();
    vi.advanceTimersByTime(4000);
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.PLAYING);
  });

  it("新的 speak() 之后，旧语音的 onend/onstart 不会改写状态或重复触发回调", () => {
    vi.useFakeTimers();
    const { last, count } = install();
    const firstEnd = vi.fn();
    const secondEnd = vi.fn();
    speak("First sentence.", firstEnd);
    const first = last();
    speak(LONG_SENTENCE, secondEnd);
    expect(count()).toBe(2);
    const second = last();

    first.onstart();
    first.onend();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.PLAYING);
    expect(firstEnd).not.toHaveBeenCalled();

    second.onstart();
    vi.advanceTimersByTime(5000);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.PLAYING);
    second.onend();
    expect(secondEnd).toHaveBeenCalledTimes(1);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.IDLE);
  });

  it("stopSpeech() 会清理看门狗，旧语音迟到的回调不再改写 stopped 状态", () => {
    vi.useFakeTimers();
    const { synth, last } = install();
    const onError = vi.fn();
    speak(LONG_SENTENCE, undefined, { onError });
    const utterance = last();
    utterance.onstart();
    stopSpeech();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.STOPPED);
    utterance.onerror({ error: "interrupted" });
    utterance.onend();
    vi.advanceTimersByTime(60000);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.STOPPED);
    expect(onError).not.toHaveBeenCalled();
    expect(synth.cancel).toHaveBeenCalled();
  });

  it("watchdog: false 时完全不设看门狗", () => {
    vi.useFakeTimers();
    const { synth } = install();
    const onError = vi.fn();
    speak(LONG_SENTENCE, undefined, { watchdog: false, onError });
    synth.cancel.mockClear();
    vi.advanceTimersByTime(120000);
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });
});
