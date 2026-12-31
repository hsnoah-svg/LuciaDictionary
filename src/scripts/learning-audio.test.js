import { describe, expect, it, vi } from "vitest";
import {
  AUDIO_KIND,
  AUDIO_STATUS,
  LETTER_COURSES,
  audioUrl,
  getAudioEntry,
  letterNameTarget,
  letterNameTargets,
  letterSoundTarget,
  letterSoundTargets,
  phonemeAudioState,
  phonicsStepTarget,
  phonicsTargetFromIpa,
  phonicsWordTarget,
  playLearningTarget,
  playLearningTargets,
  readalongTargetsFromPrompt,
  setAudioManifest,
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

const byId = Object.fromEntries(phonicsData.detailed_lessons.map((l) => [l.id, l]));

describe("A–L 字母名称、字母音与例词音频严格分离", () => {
  it("十二课各有一个字母名称目标：只读单个字母名，不加 capital、不加例词", () => {
    expect(LETTER_COURSES).toHaveLength(12);
    for (const c of LETTER_COURSES) {
      const names = letterNameTargets(c.id);
      expect(names).toHaveLength(1);
      expect(names[0].kind).toBe(AUDIO_KIND.LETTER_NAME);
      expect(names[0].ttsText).toBe(c.letter);
      expect(names[0].ipa).toBe(c.nameIpa);
      expect(names[0].ttsText).not.toMatch(/capital/i);
      expect(names[0].ttsText).toMatch(/^[A-Z]$/);
      expect(letterNameTarget(c.id)).toEqual(names[0]);
      expect(names[0].key).not.toBe(letterSoundTarget(c.id).key);
    }
    // p01 沿用已验收 MP3 键
    expect(letterNameTarget("p01").key).toBe("phonics.p01.letterName");
    expect(getAudioEntry("phonics.p01.letterName", pilotManifest).file).toBe(
      "phonics/p01/letter-name-a.mp3",
    );
  });

  it("十二课各有一个字母音目标：指向独立音素录音，不含任何可朗读例词", () => {
    for (const c of LETTER_COURSES) {
      const sounds = letterSoundTargets(c.id);
      expect(sounds).toHaveLength(1);
      const t = sounds[0];
      expect(t.kind).toBe(AUDIO_KIND.LETTER_SOUND);
      expect(t.ipa).toBe(c.soundIpa);
      expect(t.ttsText).toBe(""); // 任何兜底路径都不会朗读单词或字母名
      expect(t.key).not.toBe(letterNameTarget(c.id).key);
      expect(t.ariaLabel).toContain(t.ipa);
    }
    // /æ/ 是唯一已登记独立音素录音的字母音
    expect(letterSoundTarget("p01").key).toBe("phonics.p01.letterSound");
    expect(getAudioEntry("phonics.p01.letterSound", pilotManifest).ipa).toBe("/æ/");
    for (const c of LETTER_COURSES.slice(1)) {
      expect(letterSoundTarget(c.id).key).toMatch(/^phonics\.phoneme\./);
    }
  });

  it("禁止例词/字母名冒充字母音：/b/ 不是 ball、/k/ 不是 cat、/d/ 不是 dog", () => {
    const banned = {
      "/b/": ["ball", "B"], "/k/": ["cat", "C", "K"],
      "/d/": ["dog", "dad", "D"], "/f/": ["fish", "fan", "F"],
      "/h/": ["hat", "H"], "/dʒ/": ["jam", "jump", "J"],
      "/l/": ["leg", "lion", "L"],
    };
    for (const [ipa, words] of Object.entries(banned)) {
      const t = phonicsTargetFromIpa(ipa, "p04");
      expect(t.kind).toBe(AUDIO_KIND.LETTER_SOUND);
      expect(t.ttsText).toBe("");
      expect(words).not.toContain(t.ttsText);
      expect(t.ariaLabel).toContain(ipa);
    }
  });

  it("步骤5单字母步骤：显示音标与喇叭目标音素一致，且不是例词", () => {
    for (const c of LETTER_COURSES) {
      const lesson = byId[c.id];
      const first = lesson.blending.steps[0];
      const t = phonicsStepTarget(first, c.id);
      expect(t.kind).toBe(AUDIO_KIND.LETTER_SOUND);
      expect(t.ipa).toBe(first.sound);
      expect(t.ipa).toBe(c.soundIpa);
      expect(t.key).toBe(letterSoundTarget(c.id).key);
      expect(t.ttsText).toBe("");
      expect(t.ttsText).not.toBe(first.letters);
    }
    // Bb /k/ 与 Dd 的教学说明
    expect(phonicsStepTarget({ letters: "b", sound: "/b/" }, "p02").key).toBe("phonics.phoneme.b");
    expect(phonicsStepTarget({ letters: "c", sound: "/k/" }, "p03").key).toBe("phonics.phoneme.k");
    expect(phonicsStepTarget({ letters: "d", sound: "/d/" }, "p04").key).toBe("phonics.phoneme.d");
  });

  it("步骤5组合音走 blend，例词走 word，四类互不串用", () => {
    const blend = phonicsStepTarget({ letters: "ad", sound: "/æd/" }, "p04");
    expect(blend.kind).toBe(AUDIO_KIND.BLEND);
    expect(blend.ttsText).toBe("ad");
    const word = phonicsWordTarget("dog", "p04", "dog");
    expect(word.kind).toBe(AUDIO_KIND.WORD);
    expect(word.key).toBe("phonics.p04.dog");
    expect(word.ttsText).toBe("dog");
    expect(blend.key).not.toBe(word.key);
    expect(phonicsTargetFromIpa("/æ/", "p01").kind).toBe(AUDIO_KIND.LETTER_SOUND);
  });

  it("跟读序列：音素→拼读块→整词，未知 IPA 不用字母名冒充", () => {
    const p01 = readalongTargetsFromPrompt("跟着读：/æ/ → /æt/ → cat，每个读 3 遍", "p01");
    expect(p01.map((t) => t.kind)).toEqual([
      AUDIO_KIND.LETTER_SOUND, AUDIO_KIND.BLEND, AUDIO_KIND.WORD,
    ]);
    expect(p01.map((t) => t.key)).toEqual([
      "phonics.p01.letterSound", "phonics.p01.at", "phonics.p01.cat",
    ]);
    const p04 = readalongTargetsFromPrompt("跟着读：/d/ → /æd/ → dad，每个读 3 遍", "p04");
    expect(p04.map((t) => t.ttsText)).toEqual(["", "ad", "dad"]);
    for (const t of p01.concat(p04)) expect(t.ttsText).not.toBe("p01");
    expect(readalongTargetsFromPrompt("没有可朗读目标的提示", "p02")).toEqual([]);
  });

  it("例词目标保留单词拼写与音频键", () => {
    const target = phonicsWordTarget("apple", "p01", "apple");
    expect(target.ttsText).toBe("apple");
    expect(target.key).toBe("phonics.p01.apple");
    expect(getAudioEntry("phonics.p01.apple", pilotManifest).file).toBe("phonics/p01/apple.mp3");
  });
});

describe("方案C 音频优先、pending 保护与降级", () => {
  it("清单存在的音素录音使用 HTML5 Audio，不调用 TTS", () => {
    const { FakeAudio, instances } = makeAudioImpl("ok");
    const speak = vi.fn(() => true);
    const onEnd = vi.fn();
    const onStatus = vi.fn();
    const target = letterSoundTarget("p01");
    const started = playLearningTarget(target, {
      manifest: pilotManifest, speak, onEnd, onStatus, AudioImpl: FakeAudio,
    });
    expect(started).toBe(true);
    expect(instances).toHaveLength(1);
    expect(instances[0].url).toBe("/assets/audio/phonics/p01/letter-sound-ae.mp3");
    expect(speak).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith(AUDIO_STATUS.PLAYING);
    instances[0].onended();
    expect(onEnd).toHaveBeenCalledTimes(1);
    stopLearningAudio();
  });

  it("无独立音素录音时明确 pending：不播放、不 TTS、不朗读例词或字母名", () => {
    setAudioManifest(pilotManifest);
    const speak = vi.fn(() => true);
    const onStatus = vi.fn();
    const onPending = vi.fn();
    const t = letterSoundTarget("p02");
    expect(phonemeAudioState(t.key)).toBe("pending");
    expect(playLearningTarget(t, { speak, onStatus, onPending })).toBe(false);
    expect(speak).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith(AUDIO_STATUS.PHONEME_PENDING);
    expect(onPending).toHaveBeenCalledWith(t);
  });

  it("音素录音加载失败也不降级到 TTS 词", async () => {
    const { FakeAudio } = makeAudioImpl("error");
    const speak = vi.fn(() => true);
    const onStatus = vi.fn();
    playLearningTarget(letterSoundTarget("p01"), {
      manifest: pilotManifest, speak, onStatus, AudioImpl: FakeAudio,
    });
    await new Promise((r) => setTimeout(r, 10));
    expect(speak).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith(AUDIO_STATUS.PHONEME_PENDING);
    stopLearningAudio();
  });

  it("清单不存在的字母名称目标只用 TTS 朗读单个字母名", () => {
    const speak = vi.fn(() => true);
    expect(playLearningTarget(letterNameTarget("p07"), { manifest: pilotManifest, speak })).toBe(true);
    expect(speak).toHaveBeenCalledWith("G", undefined);
  });

  it("音频加载失败时普通目标降级到安全 TTS 文本", async () => {
    const { FakeAudio } = makeAudioImpl("error");
    const speak = vi.fn(() => true);
    const onStatus = vi.fn();
    playLearningTarget(phonicsWordTarget("apple", "p01", "apple"), {
      manifest: pilotManifest, speak, onStatus, AudioImpl: FakeAudio,
    });
    await new Promise((r) => setTimeout(r, 10));
    expect(speak).toHaveBeenCalledWith("apple", undefined);
    expect(onStatus).toHaveBeenCalledWith(AUDIO_STATUS.TTS_FALLBACK);
    stopLearningAudio();
  });

  it("主动停止会暂停音频并复位状态", () => {
    const { FakeAudio, instances } = makeAudioImpl("ok");
    const speak = vi.fn(() => true);
    playLearningTarget(letterSoundTarget("p01"), {
      manifest: pilotManifest, speak, AudioImpl: FakeAudio,
    });
    stopLearningAudio();
    expect(instances[0].paused).toBe(true);
    expect(instances[0].currentTime).toBe(0);
  });

  it("跟读序列按顺序播放多个目标，并跳过无录音的音素继续后续目标", () => {
    const { FakeAudio, instances } = makeAudioImpl("ok");
    const speak = vi.fn(() => true);
    const onStatus = vi.fn();
    playLearningTargets(readalongTargetsFromPrompt("跟着读：/æ/ → /æt/ → cat", "p01"), {
      manifest: pilotManifest, speak, onStatus, AudioImpl: FakeAudio,
    });
    expect(instances[0].url).toContain("letter-sound-ae.mp3");
    instances[0].onended();
    expect(instances[1].url).toContain("at.mp3");
    instances[1].onended();
    expect(instances[2].url).toContain("cat.mp3");
    expect(speak).not.toHaveBeenCalled();
    stopLearningAudio();

    const p04 = readalongTargetsFromPrompt("跟着读：/d/ → /æd/ → dad", "p04");
    const speak2 = vi.fn(() => true);
    const onStatus2 = vi.fn();
    playLearningTargets(p04, { manifest: pilotManifest, speak: speak2, onStatus: onStatus2 });
    expect(onStatus2).toHaveBeenCalledWith(AUDIO_STATUS.PHONEME_PENDING);
    expect(speak2).toHaveBeenCalledWith("ad", expect.anything());
    expect(speak2).not.toHaveBeenCalledWith("dog", expect.anything());
  });

  it("音素录音确认状态只由清单中 letterSound 条目决定", () => {
    expect(phonemeAudioState("phonics.p01.letterSound", pilotManifest)).toBe("confirmed");
    expect(phonemeAudioState("phonics.phoneme.b", pilotManifest)).toBe("pending");
    expect(phonemeAudioState("phonics.p01.apple", pilotManifest)).toBe("pending");
  });

  it("audioUrl 与清单条目拼接正确", () => {
    expect(audioUrl(getAudioEntry("phonics.p01.at", pilotManifest), pilotManifest)).toBe(
      "/assets/audio/phonics/p01/at.mp3",
    );
  });
});
