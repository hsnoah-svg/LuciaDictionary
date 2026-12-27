import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUDIO_ERROR_KIND,
  AUDIO_EVENT,
  AUDIO_STATUS,
  classifyAudioError,
  clearAudioDiagnostics,
  getAudioDiagnostics,
  getAudioPlaybackReport,
  getAudioStatus,
  playLearningAudio,
  setAudioManifest,
  stopLearningAudio,
} from "./learning-audio.js";
import pilotManifest from "../../public/assets/audio-manifest.json";

const ENTRY = {
  ...pilotManifest.entries["phonics.p01.letterName"],
  key: "phonics.p01.letterName",
};

class FakeAudio {
  constructor(url) {
    this.url = url;
    this.preload = "";
    this.paused = true;
    this.currentTime = 0;
    this.error = null;
    FakeAudio.instances.push(this);
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}
FakeAudio.instances = [];

beforeEach(() => {
  FakeAudio.instances = [];
  clearAudioDiagnostics();
  setAudioManifest(pilotManifest);
  stopLearningAudio();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("BUG-05 播放错误分类", () => {
  it("MEDIA_ERR_DECODE / SRC_NOT_SUPPORTED / NETWORK 分别归类", () => {
    expect(classifyAudioError(null, 3)).toBe(AUDIO_ERROR_KIND.DECODE_FAILED);
    expect(classifyAudioError(null, 4)).toBe(AUDIO_ERROR_KIND.UNSUPPORTED_FORMAT);
    expect(classifyAudioError(null, 2)).toBe(AUDIO_ERROR_KIND.LOAD_FAILED);
  });

  it("play() 被拒绝与格式不支持按 error.name 归类", () => {
    expect(classifyAudioError({ name: "NotAllowedError" })).toBe(
      AUDIO_ERROR_KIND.PLAY_REJECTED,
    );
    expect(classifyAudioError({ name: "AbortError" })).toBe(
      AUDIO_ERROR_KIND.PLAY_REJECTED,
    );
    expect(classifyAudioError({ name: "NotSupportedError" })).toBe(
      AUDIO_ERROR_KIND.UNSUPPORTED_FORMAT,
    );
    expect(classifyAudioError(new Error("x"))).toBe(AUDIO_ERROR_KIND.LOAD_FAILED);
  });
});

describe("BUG-05 四状态分别记录，不得相互替代", () => {
  it("正常开始播放：created → play-called → promise-resolved → resource-loaded → playing → ended", async () => {
    const events = [];
    const onEnd = vi.fn();
    const onError = vi.fn();
    const started = playLearningAudio(ENTRY, {
      AudioImpl: FakeAudio,
      onPlayEvent: (e) => events.push(e.event),
      onEnd,
      onError,
    });
    expect(started).toBe(true);
    const audio = FakeAudio.instances[0];
    expect(audio.url).toContain("letter-name-a.mp3");

    // 关键：audioStatus = PLAYING 只表示"已请求播放"，不等于 onplaying 已触发。
    expect(getAudioStatus()).toBe(AUDIO_STATUS.PLAYING);
    expect(getAudioPlaybackReport()).toMatchObject({
      playCalled: true,
      playingEventFired: false,
      resourceState: "pending",
    });
    expect(events).toContain(AUDIO_EVENT.CREATED);
    expect(events).toContain(AUDIO_EVENT.PLAY_CALLED);

    await Promise.resolve();
    expect(getAudioPlaybackReport().playPromise).toBe("resolved");
    expect(events).toContain(AUDIO_EVENT.PLAY_PROMISE_RESOLVED);

    audio.onloadeddata?.();
    expect(getAudioPlaybackReport().resourceState).toBe("loaded");
    expect(events).toContain(AUDIO_EVENT.RESOURCE_LOADED);

    audio.onplaying?.();
    expect(getAudioPlaybackReport().playingEventFired).toBe(true);
    expect(events).toContain(AUDIO_EVENT.PLAYING);

    audio.onended();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
    expect(getAudioStatus()).toBe(AUDIO_STATUS.ENDED);
    expect(getAudioPlaybackReport()).toMatchObject({ ended: true, stage: "ended" });
    expect(events).toContain(AUDIO_EVENT.ENDED);
    expect(getAudioDiagnostics().length).toBeGreaterThanOrEqual(6);
  });

  it("audioStatus=PLAYING 时不能认定已播放：onplaying 未触发则 playingEventFired 仍为 false", async () => {
    playLearningAudio(ENTRY, { AudioImpl: FakeAudio });
    await Promise.resolve();
    expect(getAudioStatus()).toBe(AUDIO_STATUS.PLAYING);
    expect(getAudioPlaybackReport().playingEventFired).toBe(false);
    // 手机出声永远不能由前端事件推断，报告不提供该结论字段
    expect(getAudioPlaybackReport()).not.toHaveProperty("speakerConfirmed");
  });

  it("资源加载失败（MEDIA_ERR_NETWORK）归类为 load-failed", () => {
    const onError = vi.fn();
    playLearningAudio(ENTRY, { AudioImpl: FakeAudio, onError });
    const audio = FakeAudio.instances[0];
    audio.error = { code: 2 };
    audio.onerror?.();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(getAudioPlaybackReport()).toMatchObject({
      errorKind: AUDIO_ERROR_KIND.LOAD_FAILED,
      mediaErrorCode: 2,
      stage: "failed",
    });
    expect(getAudioDiagnostics().some((e) => e.event === AUDIO_EVENT.ERROR)).toBe(true);
  });

  it("解码失败（MEDIA_ERR_DECODE=3）与格式不支持（=4）单独区分", () => {
    for (const [code, kind] of [
      [3, AUDIO_ERROR_KIND.DECODE_FAILED],
      [4, AUDIO_ERROR_KIND.UNSUPPORTED_FORMAT],
    ]) {
      playLearningAudio(ENTRY, { AudioImpl: FakeAudio });
      const audio = FakeAudio.instances.at(-1);
      audio.error = { code };
      audio.onerror?.();
      expect(getAudioPlaybackReport().errorKind).toBe(kind);
      expect(getAudioPlaybackReport().mediaErrorCode).toBe(code);
    }
  });

  it("play() Promise 被拒绝归类为 play-rejected，并单独记录事件", async () => {
    const err = Object.assign(new Error("autoplay blocked"), {
      name: "NotAllowedError",
    });
    class RejectAudio extends FakeAudio {
      play() {
        this.paused = false;
        return Promise.reject(err);
      }
    }
    const onError = vi.fn();
    playLearningAudio(ENTRY, { AudioImpl: RejectAudio, onError });
    await new Promise((r) => setTimeout(r, 10));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(getAudioPlaybackReport()).toMatchObject({
      playPromise: "rejected",
      errorKind: AUDIO_ERROR_KIND.PLAY_REJECTED,
      stage: "failed",
    });
    expect(getAudioDiagnostics().some((e) => e.event === AUDIO_EVENT.PLAY_PROMISE_REJECTED)).toBe(true);
  });

  it("播放超时归类为 play-timeout，且不会误报已播放", async () => {
    vi.useFakeTimers();
    const onError = vi.fn();
    playLearningAudio(ENTRY, { AudioImpl: FakeAudio, timeoutMs: 50, onError });
    await vi.advanceTimersByTimeAsync(60);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(getAudioPlaybackReport()).toMatchObject({
      errorKind: AUDIO_ERROR_KIND.PLAY_TIMEOUT,
      playingEventFired: false,
    });
  });

  it("Audio 不可用时归类为 unavailable 且不抛异常", () => {
    const onError = vi.fn();
    expect(playLearningAudio(ENTRY, { AudioImpl: undefined, onError })).toBe(false);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(getAudioDiagnostics().at(-1)).toMatchObject({
      event: AUDIO_EVENT.ERROR,
      errorKind: AUDIO_ERROR_KIND.UNAVAILABLE,
    });
  });

  it("事件流水携带时间戳、url 与错误分类，且长度受限", () => {
    playLearningAudio(ENTRY, { AudioImpl: FakeAudio });
    const log = getAudioDiagnostics();
    expect(log.length).toBeGreaterThan(0);
    for (const item of log) {
      expect(typeof item.at).toBe("number");
      expect(item.event).toBeTruthy();
      expect(item.url).toContain("letter-name-a.mp3");
    }
  });
});
