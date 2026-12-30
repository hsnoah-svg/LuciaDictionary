import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SPEECH_STATUS,
  getSpeechStatus,
  safeGetVoices,
  setupVoices,
  speak,
  stopSpeech,
} from "./speech.js";

const originalSpeechSynthesis = globalThis.speechSynthesis;
const originalUtterance = globalThis.SpeechSynthesisUtterance;

function install(overrides = {}) {
  const listeners = {};
  const synth = {
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    speak: vi.fn(),
    getVoices: vi.fn(() => [{ name: "Samantha", lang: "en-US", localService: true }]),
    addEventListener: vi.fn((name, cb) => {
      listeners[name] = cb;
    }),
    ...overrides,
  };
  class Utterance {
    constructor(text) {
      this.text = text;
    }
  }
  globalThis.speechSynthesis = synth;
  globalThis.SpeechSynthesisUtterance = Utterance;
  return { synth, Utterance, listeners, last: () => synth.speak.mock.calls[0]?.[0] };
}

afterEach(() => {
  vi.useRealTimers();
  globalThis.speechSynthesis = originalSpeechSynthesis;
  globalThis.SpeechSynthesisUtterance = originalUtterance;
  vi.unstubAllGlobals();
});

describe("BUG-02 TTS 兼容性与状态区分", () => {
  it("A: Web Speech API 不存在时返回 false 并给出明确提示", () => {
    globalThis.speechSynthesis = undefined;
    globalThis.SpeechSynthesisUtterance = undefined;
    const onUnavailable = vi.fn();
    expect(speak("cat", undefined, { onUnavailable })).toBe(false);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.UNSUPPORTED);
    expect(onUnavailable).toHaveBeenCalledWith(
      "当前浏览器不支持朗读。",
      SPEECH_STATUS.UNSUPPORTED,
    );
  });

  it("B: getVoices 抛异常时不崩溃，状态标记为语音列表为空", () => {
    const { synth } = install({ getVoices: () => { throw new Error("blocked"); } });
    expect(safeGetVoices()).toEqual([]);
    const onStatus = vi.fn();
    expect(speak("cat", undefined, { onStatus })).toBe(true);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.NO_VOICES);
    expect(getSpeechStatus().voicesCount).toBe(0);
    expect(synth.speak).toHaveBeenCalledTimes(1);
  });

  it("voiceschanged 异步初始化后更新语音状态", () => {
    let voices = [];
    const { listeners } = install({ getVoices: () => voices });
    setupVoices();
    speak("cat", undefined, { watchdog: false });
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.NO_VOICES);
    voices = [{ name: "Google US English", lang: "en-US", localService: false }];
    listeners.voiceschanged?.();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.PLAYING);
    expect(getSpeechStatus().voicesCount).toBe(1);
  });

  it("C: utterance.onerror 触发引擎失败状态与回调", () => {
    const { last } = install();
    const onError = vi.fn();
    expect(speak("cat", undefined, { onError })).toBe(true);
    last().onerror({ error: "not-allowed" });
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.ENGINE_ERROR);
    expect(getSpeechStatus().reason).toBe("not-allowed");
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("speak 同步抛异常时返回 false 而不是假装成功", () => {
    install({ speak: () => { throw new Error("synthesis failed"); } });
    const onError = vi.fn();
    expect(speak("cat", undefined, { onError })).toBe(false);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.ENGINE_ERROR);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("onstart 未触发时启动看门狗识别静默失败（Android 微信场景）", () => {
    vi.useFakeTimers();
    const { synth, last } = install({
      getVoices: () => [],
    });
    const onError = vi.fn();
    expect(speak("cat", undefined, { onError })).toBe(true);
    vi.advanceTimersByTime(2600);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.ENGINE_ERROR);
    expect(getSpeechStatus().reason).toBe("no-start-watchdog");
    expect(synth.cancel).toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(last().onerror).toBeTypeOf("function");
  });

  it("D: 正常播放完成时状态复位为 idle", () => {
    const { last } = install();
    const onEnd = vi.fn();
    expect(speak("cat", onEnd)).toBe(true);
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.PLAYING);
    last().onend();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.IDLE);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("E: 主动停止调用 cancel 并标记 stopped", () => {
    const { synth } = install();
    speak("cat", undefined, { watchdog: false });
    stopSpeech();
    expect(synth.cancel).toHaveBeenCalled();
    expect(getSpeechStatus().status).toBe(SPEECH_STATUS.STOPPED);
  });
});
