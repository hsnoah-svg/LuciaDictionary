import { describe, expect, it, vi } from "vitest";
import {
  AUDIO_STATUS,
  audioUrl,
  getAudioEntry,
  letterNameTarget,
  phonicsStepTarget,
  phonicsTargetFromIpa,
  phonicsWordTarget,
  playLearningTarget,
  playLearningTargets,
  readalongTargetsFromPrompt,
  stopLearningAudio,
} from "./learning-audio.js";
import pilotManifest from "../../public/assets/audio-manifest.json";
import phonicsData from "../../public/assets/phonics-curriculum.json";

function makeAudioImpl(behavior = "ok") {
  const instances = [];
  class FakeAudio {
    constructor(url) {
      this.url = url;
      this.preload = "";
      this.paused = true;
      this.currentTime = 0;
      instances.push(this);
    }
    play() {
      this.paused = false;
      if (behavior === "error") {
        setTimeout(() => this.onerror?.(new Error("load failed")), 0);
      } else if (behavior === "reject") {
        return Promise.reject(new Error("autoplay blocked"));
      }
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
  }
  return { FakeAudio, instances };
}

describe("BUG-01 字母名称、字母音与单词发音严格区分", () => {
  it("A 的字母名称 /eɪ/ 与短元音 /æ/ 不共用目标或文本", () => {
    const name = letterNameTarget("p01");
    const sound = phonicsTargetFromIpa("/æ/", "p01");
    expect(name.ttsText).toBe("A");
    expect(name.key).toBe("phonics.p01.letterName");
    expect(sound.ttsText).toBe("cat");
    expect(sound.key).toBe("phonics.p01.letterSound");
    expect(sound.ttsText).not.toBe("A");
    expect(sound.ttsText).not.toBe("æ");
    expect(getAudioEntry(name.key, pilotManifest).file).not.toBe(
      getAudioEntry(sound.key, pilotManifest).file,
    );
  });

  it("B 的字母名称 /biː/ 与字母音 /b/ 严格区分", () => {
    const name = letterNameTarget("p02");
    const sound = phonicsTargetFromIpa("/b/", "p02");
    expect(name.ttsText).toBe("B");
    expect(sound.ttsText).toBe("ball");
    expect(sound.ttsText).not.toBe("b");
    expect(sound.ttsText).not.toBe("B");
  });

  it("C 的字母名称 /siː/ 与硬音 /k/ 严格区分", () => {
    const name = letterNameTarget("p03");
    const sound = phonicsTargetFromIpa("/k/", "p03");
    expect(name.ttsText).toBe("C");
    expect(sound.ttsText).toBe("cat");
    expect(sound.ttsText).not.toBe("k");
    expect(sound.ttsText).not.toBe("C");
  });

  it("p01/p02/p03 拼读步骤不把 IPA 字符直接传给 TTS", () => {
    for (const lesson of phonicsData.detailed_lessons) {
      for (const step of lesson.blending.steps) {
        const target = phonicsStepTarget(step, lesson.id);
        expect(target).toBeTruthy();
        expect(target.ttsText).not.toMatch(/^[æbk]$/);
        expect(target.ttsText).not.toBe(step.sound.replace(/\//g, ""));
        expect(target.ttsText).not.toBe(lesson.id);
        if (step.letters.length === 1) {
          expect(target.ariaLabel).toContain(step.sound);
        }
      }
    }
  });

  it("第7环节纯音素提示不再朗读课程编号", () => {
    const p02 = readalongTargetsFromPrompt(
      "听 /b/ 和 /p/，把手放喉咙上，哪一个是振动的？",
      "p02",
    );
    expect(p02.length).toBe(2);
    expect(p02.map((t) => t.ttsText)).toEqual(["ball", "pen"]);
    for (const t of p02) expect(t.ttsText).not.toBe("p02");

    const p03 = readalongTargetsFromPrompt(
      "跟着读：/k/ → /æt/ → cat，每个读 3 遍",
      "p03",
    );
    expect(p03.map((t) => t.ttsText)).toEqual(["cat", "at", "cat"]);
    expect(readalongTargetsFromPrompt("没有可朗读目标的提示", "p02")).toEqual([]);
  });

  it("例词目标保留单词拼写与音频键", () => {
    const target = phonicsWordTarget("apple", "p01", "apple");
    expect(target.ttsText).toBe("apple");
    expect(target.key).toBe("phonics.p01.apple");
    expect(target.ariaLabel).toContain("apple");
  });
});

describe("BUG-02 方案C 音频优先与降级", () => {
  it("清单存在的目标使用 HTML5 Audio，不调用 TTS", () => {
    const { FakeAudio, instances } = makeAudioImpl("ok");
    const speak = vi.fn(() => true);
    const onEnd = vi.fn();
    const onStatus = vi.fn();
    const target = phonicsTargetFromIpa("/æ/", "p01");
    const started = playLearningTarget(target, {
      manifest: pilotManifest,
      speak,
      onEnd,
      onStatus,
      AudioImpl: FakeAudio,
    });
    expect(started).toBe(true);
    expect(instances).toHaveLength(1);
    expect(instances[0].url).toBe(
      audioUrl(getAudioEntry(target.key, pilotManifest), pilotManifest),
    );
    expect(instances[0].url).toBe("/assets/audio/phonics/p01/letter-sound-ae.mp3");
    expect(speak).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith(AUDIO_STATUS.PLAYING);
    instances[0].onended();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("音频加载失败时降级到安全 TTS 文本", async () => {
    const { FakeAudio } = makeAudioImpl("error");
    const speak = vi.fn(() => true);
    const onStatus = vi.fn();
    playLearningTarget(phonicsStepTarget({ letters: "a", sound: "/æ/" }, "p01"), {
      manifest: pilotManifest,
      speak,
      onStatus,
      AudioImpl: FakeAudio,
    });
    await new Promise((r) => setTimeout(r, 10));
    expect(speak).toHaveBeenCalledWith("cat", undefined);
    expect(onStatus).toHaveBeenCalledWith(AUDIO_STATUS.TTS_FALLBACK);
  });

  it("清单不存在的目标直接使用安全 TTS 文本", () => {
    const speak = vi.fn(() => true);
    const target = phonicsStepTarget({ letters: "b", sound: "/b/" }, "p02");
    expect(playLearningTarget(target, { manifest: pilotManifest, speak })).toBe(true);
    expect(speak).toHaveBeenCalledWith("ball", undefined);
  });

  it("主动停止会暂停音频并复位状态", () => {
    const { FakeAudio, instances } = makeAudioImpl("ok");
    const speak = vi.fn(() => true);
    playLearningTarget(phonicsTargetFromIpa("/æ/", "p01"), {
      manifest: pilotManifest,
      speak,
      AudioImpl: FakeAudio,
    });
    stopLearningAudio();
    expect(instances[0].paused).toBe(true);
    expect(instances[0].currentTime).toBe(0);
  });

  it("跟读序列按顺序播放多个目标", () => {
    const { FakeAudio, instances } = makeAudioImpl("ok");
    const speak = vi.fn(() => true);
    const targets = readalongTargetsFromPrompt("跟着读：/æ/ → /æt/ → cat", "p01");
    playLearningTargets(targets, {
      manifest: pilotManifest,
      speak,
      AudioImpl: FakeAudio,
    });
    expect(instances[0].url).toContain("letter-sound-ae.mp3");
    instances[0].onended();
    expect(instances[1].url).toContain("at.mp3");
    instances[1].onended();
    expect(instances[2].url).toContain("cat.mp3");
    expect(speak).not.toHaveBeenCalled();
  });
});
