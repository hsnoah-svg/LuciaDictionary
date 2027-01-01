import { describe, expect, it, vi } from "vitest";
import {
  AUDIO_KIND,
  AUDIO_STATUS,
  LETTER_COURSES,
  LETTER_NAME_SPOKEN,
  isSafeLetterNameText,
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

// 精简清单：只保留已验收的 27 条，用于验证「无独立音素录音」时的 pending 保护
// 与失败提示仍然有效（完整清单已补齐 10 个音素与 11 个字母名称）。
const LEGACY_KEYS = Object.keys(pilotManifest.entries).filter(
  (k) => !/^phonics\.phoneme\./.test(k) && !/^phonics\.letterName\./.test(k)
    && !/^phonics\.blend\./.test(k),
);
const legacyManifest = {
  ...pilotManifest,
  entries: Object.fromEntries(LEGACY_KEYS.map((k) => [k, pilotManifest.entries[k]])),
};

describe("A–L 字母名称、字母音与例词音频严格分离", () => {
  it("十二课各有一个字母名称目标：TTS 文本只可能是字母名称读音，绝无 capital/例词/说明文字", () => {
    expect(LETTER_COURSES).toHaveLength(12);
    for (const c of LETTER_COURSES) {
      const names = letterNameTargets(c.id);
      expect(names).toHaveLength(1);
      const t = names[0];
      expect(t.kind).toBe(AUDIO_KIND.LETTER_NAME);
      expect(t.ipa).toBe(c.nameIpa);
      // 关键：不再是孤立大写字母（iOS 微信 TTS 会读成 "capital B"）
      expect(t.ttsText).toBe(LETTER_NAME_SPOKEN[c.letter]);
      expect(isSafeLetterNameText(t.ttsText)).toBe(true);
      expect(t.ttsText).not.toMatch(/capital|uppercase|lowercase|大写|小写/i);
      expect(t.ttsText).not.toMatch(/^[A-Z]$/);
      for (const w of ["ball", "cat", "dog", "fish", "hat", "jam", "leg"]) {
        expect(t.ttsText.toLowerCase()).not.toBe(w);
      }
      // 固定音频映射：A 沿用已验收 MP3，其余各课独立 letterName MP3
      const entry = getAudioEntry(t.key, pilotManifest);
      expect(entry).not.toBeNull();
      expect(entry.kind).toBe(AUDIO_KIND.LETTER_NAME);
      expect(entry.ipa).toBe(c.nameIpa);
      expect(entry.file).toMatch(/\.mp3$/);
      expect(entry.file).not.toContain("letter-sound");
      expect(entry.file).not.toContain("phonemes/");
      expect(letterNameTarget(c.id)).toEqual(t);
      expect(t.key).not.toBe(letterSoundTarget(c.id).key);
    }
    expect(letterNameTarget("p01").key).toBe("phonics.p01.letterName");
    expect(getAudioEntry("phonics.p01.letterName", pilotManifest).file).toBe(
      "phonics/p01/letter-name-a.mp3",
    );
    expect(letterNameTarget("p02").key).toBe("phonics.letterName.b");
    expect(letterNameTarget("p12").key).toBe("phonics.letterName.l");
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
    // /æ/ 沿用已验收 MP3；其余 10 个音素各有独立 letterSound 资源，C/K 共用 /k/
    expect(letterSoundTarget("p01").key).toBe("phonics.p01.letterSound");
    expect(getAudioEntry("phonics.p01.letterSound", pilotManifest).ipa).toBe("/æ/");
    for (const c of LETTER_COURSES.slice(1)) {
      expect(letterSoundTarget(c.id).key).toMatch(/^phonics\.phoneme\./);
      const entry = getAudioEntry(letterSoundTarget(c.id).key, pilotManifest);
      expect(entry).not.toBeNull();
      expect(entry.kind).toBe(AUDIO_KIND.LETTER_SOUND);
      expect(entry.ipa).toBe(c.soundIpa);
      expect(entry.file).toMatch(/^phonics\/phonemes\/.+\.mp3$/);
      expect(entry.source).toMatch(/裁/); // 裁切法，非 TTS 读 IPA
      expect(entry.humanListening).toBe("pending-iphone-wechat");
      expect(phonemeAudioState(letterSoundTarget(c.id).key, pilotManifest)).toBe("confirmed");
    }
    // Cc 与 Kk 的 /k/ 共用同一经过登记的音素资源，映射清晰
    expect(letterSoundTarget("p03").key).toBe(letterSoundTarget("p11").key);
    expect(letterSoundTarget("p03").key).toBe("phonics.phoneme.k");
  });

  it("十二个字母音资源与字母名称资源互不串用，且原 27 条 MP3 保留", () => {
    const names = new Set(LETTER_COURSES.map((c) => letterNameTarget(c.id).key));
    const sounds = new Set(LETTER_COURSES.map((c) => letterSoundTarget(c.id).key));
    expect(names.size).toBe(12);
    expect(sounds.size).toBe(11); // C/K 共用 /k/
    for (const k of sounds) expect(names.has(k)).toBe(false);
    expect(LEGACY_KEYS).toHaveLength(27);
    for (const k of LEGACY_KEYS) expect(pilotManifest.entries[k]).toEqual(legacyManifest.entries[k]);
    // 原 48 条（27 已验收 + 21 条 A–L 新增）完整保留；K/L 组合音修复再追加 2 条。
    expect(Object.keys(pilotManifest.entries)).toHaveLength(50);
    expect(getAudioEntry("phonics.blend.p11.id", pilotManifest).ipa).toBe("/ɪd/");
    expect(getAudioEntry("phonics.blend.p12.ip", pilotManifest).ipa).toBe("/ɪp/");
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

  it("步骤5 全部十二课单字母喇叭：与「听字母音」是同一资源 ID，且实际播放该 MP3", () => {
    for (const c of LETTER_COURSES) {
      const step = byId[c.id].blending.steps[0];
      const target = phonicsStepTarget(step, c.id);
      const sound = letterSoundTarget(c.id);
      expect(target.key).toBe(sound.key); // 同一音素资源映射
      expect(target.kind).toBe(AUDIO_KIND.LETTER_SOUND);
      const { FakeAudio, instances } = makeAudioImpl("ok");
      const speak = vi.fn(() => true);
      const started = playLearningTarget(target, {
        manifest: pilotManifest, speak, AudioImpl: FakeAudio,
      });
      expect(started).toBe(true);
      expect(instances).toHaveLength(1);
      expect(instances[0].url).toBe(audioUrl(getAudioEntry(sound.key, pilotManifest), pilotManifest));
      // Aa 沿用已验收 /æ/ MP3；B–L 使用新增的独立音素 MP3
      expect(instances[0].url).toContain(
        c.id === "p01" ? "letter-sound-ae.mp3" : "/assets/audio/phonics/phonemes/",
      );
      expect(speak).not.toHaveBeenCalled();
      stopLearningAudio();
    }
  });

  it("ed / bed 组合音与 Aa /æ/ 回归：blend 与 letterSound 各自独立", () => {
    for (const id of ["p02"]) {
      const lesson = byId[id];
      for (const step of lesson.blending.steps.slice(1)) {
        const t = phonicsStepTarget(step, id);
        expect(t.kind).toBe(AUDIO_KIND.BLEND);
        expect(t.ttsText).toBe(step.letters);
        expect(phonemeAudioState(t.key, pilotManifest)).not.toBe(undefined);
      }
    }
    expect(phonicsStepTarget({ letters: "ed", sound: "/ɛd/" }, "p02").ttsText).toBe("ed");
    expect(phonicsStepTarget({ letters: "bed", sound: "/bɛd/" }, "p02").ttsText).toBe("bed");
    expect(letterSoundTarget("p01").key).toBe("phonics.p01.letterSound");
    const { FakeAudio, instances } = makeAudioImpl("ok");
    playLearningTarget(letterSoundTarget("p01"), { manifest: pilotManifest, AudioImpl: FakeAudio });
    expect(instances[0].url).toContain("letter-sound-ae.mp3");
    stopLearningAudio();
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
    setAudioManifest(legacyManifest);
    const speak = vi.fn(() => true);
    const onStatus = vi.fn();
    const onPending = vi.fn();
    const onError = vi.fn();
    const t = letterSoundTarget("p02");
    expect(phonemeAudioState(t.key)).toBe("pending");
    expect(playLearningTarget(t, { speak, onStatus, onPending, onError })).toBe(false);
    expect(speak).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith(AUDIO_STATUS.PHONEME_PENDING);
    expect(onPending).toHaveBeenCalledWith(t);
    expect(onError).toHaveBeenCalled(); // 明确错误回调，不静默当成播放成功
    setAudioManifest(null);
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

  it("十二个字母名称优先播放各自独立 MP3，绝不调用 TTS（杜绝 capital）", () => {
    for (const c of LETTER_COURSES) {
      const t = letterNameTarget(c.id);
      const { FakeAudio, instances } = makeAudioImpl("ok");
      const speak = vi.fn(() => true);
      const started = playLearningTarget(t, { manifest: pilotManifest, speak, AudioImpl: FakeAudio });
      expect(started).toBe(true);
      expect(instances).toHaveLength(1);
      expect(instances[0].url).toBe(audioUrl(getAudioEntry(t.key, pilotManifest), pilotManifest));
      expect(speak).not.toHaveBeenCalled();
      stopLearningAudio();
    }
  });

  it("字母名称 MP3 缺失时兜底文本仍是字母名称读音，不是孤立大写字母或例词", () => {
    const speak = vi.fn(() => true);
    expect(playLearningTarget(letterNameTarget("p07"), { manifest: legacyManifest, speak })).toBe(true);
    expect(speak).toHaveBeenCalledWith("gee", undefined);
    expect(speak).not.toHaveBeenCalledWith("G", undefined);
    expect(speak).not.toHaveBeenCalledWith("capital G", undefined);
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

    // 用精简清单验证「跳过 pending 音素并继续后续目标」的守卫仍有效
    const p04 = readalongTargetsFromPrompt("跟着读：/d/ → /æd/ → dad", "p04");
    const speak2 = vi.fn(() => true);
    const onStatus2 = vi.fn();
    playLearningTargets(p04, { manifest: legacyManifest, speak: speak2, onStatus: onStatus2 });
    expect(onStatus2).toHaveBeenCalledWith(AUDIO_STATUS.PHONEME_PENDING);
    expect(speak2).toHaveBeenCalledWith("ad", expect.anything());
    expect(speak2).not.toHaveBeenCalledWith("dog", expect.anything());
  });

  it("音素录音确认状态只由清单中 letterSound 条目决定", () => {
    expect(phonemeAudioState("phonics.p01.letterSound", pilotManifest)).toBe("confirmed");
    expect(phonemeAudioState("phonics.phoneme.b", pilotManifest)).toBe("confirmed");
    expect(phonemeAudioState("phonics.phoneme.b", legacyManifest)).toBe("pending");
    expect(phonemeAudioState("phonics.p01.apple", pilotManifest)).toBe("pending");
    expect(phonemeAudioState("phonics.letterName.b", pilotManifest)).toBe("pending");
  });

  it("已登记音素资源加载失败：明确 onError，不静默显示播放成功，也不降级 TTS", async () => {
    const { FakeAudio } = makeAudioImpl("error");
    const speak = vi.fn(() => true);
    const onError = vi.fn();
    const onStatus = vi.fn();
    playLearningTarget(letterSoundTarget("p02"), {
      manifest: pilotManifest, speak, onError, onStatus, AudioImpl: FakeAudio,
    });
    await new Promise((r) => setTimeout(r, 10));
    expect(onError).toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith(AUDIO_STATUS.PHONEME_PENDING);
    expect(speak).not.toHaveBeenCalled();
    stopLearningAudio();
  });

  it("audioUrl 与清单条目拼接正确", () => {
    expect(audioUrl(getAudioEntry("phonics.p01.at", pilotManifest), pilotManifest)).toBe(
      "/assets/audio/phonics/p01/at.mp3",
    );
  });
});

// ── K/L 短元音 /ɪ/ 组合音定点修复专项（方案 A）──────────────────────────────
// 重点：在代码层验证「字母名称 / 字母音素 / 拼读组合音」三层使用不同映射，
// 不只检查按钮文字或页面显示。
describe("K/L 组合音修复：三层映射在代码层严格分离", () => {
  const K_ID = "phonics.blend.p11.id";
  const L_ID = "phonics.blend.p12.ip";
  const K_FILE = "/assets/audio/phonics/blends/id.mp3";
  const L_FILE = "/assets/audio/phonics/blends/ip.mp3";

  it("清单新增两条 blend 组合音：独立资源 ID、IPA、路径、待真机听音状态", () => {
    for (const [key, ipa, file] of [
      [K_ID, "/ɪd/", "phonics/blends/id.mp3"],
      [L_ID, "/ɪp/", "phonics/blends/ip.mp3"],
    ]) {
      const e = getAudioEntry(key, pilotManifest);
      expect(e).toBeTruthy();
      expect(e.kind).toBe(AUDIO_KIND.BLEND);
      expect(e.ipa).toBe(ipa);
      expect(e.file).toBe(file);
      expect(e.durationSec).toBeGreaterThan(0);
      expect(e.source).toMatch(/SAPI Zira/);
      expect(e.source).toMatch(/裁出 .* 组合音段/);
      expect(e.source).toMatch(/短元音 \/ɪ\//);
      expect(e.source).toMatch(/非 TTS 读 IPA、非字母名称 I \/aɪ\/、非例词整词/);
      expect(e.humanListening).toBe("pending-iphone-wechat");
    }
    // 原 48 条一条不少；新增恰好两条。
    expect(Object.keys(pilotManifest.entries)).toHaveLength(50);
    expect(Object.keys(pilotManifest.entries).filter((k) => k.endsWith(".id") || k.endsWith(".ip")))
      .toEqual([K_ID, L_ID]);
  });

  it("K 步骤5 与 L 步骤5：phonicsStepTarget 解析出同一 blend 资源 ID（代码层）", () => {
    for (const [lessonId, ipa, key] of [["p11", "/ɪd/", K_ID], ["p12", "/ɪp/", L_ID]]) {
      const l = byId[lessonId];
      const steps = l.blending.steps;
      const hit = steps.find((s) => s.sound === ipa);
      expect(hit, `${lessonId} 课程数据应含 ${ipa} 拼读步骤`).toBeTruthy();
      const t = phonicsStepTarget(hit, lessonId);
      expect(t.key).toBe(key);
      expect(t.kind).toBe(AUDIO_KIND.BLEND);
      expect(t.ipa).toBe(ipa);
      // 目标是组合音，绝不是字母名称 I /aɪ/，也不是单音素 letterSound。
      expect(t.kind).not.toBe(AUDIO_KIND.LETTER_NAME);
      expect(t.kind).not.toBe(AUDIO_KIND.LETTER_SOUND);
      expect(t.key).not.toBe(letterNameTarget("p09").key);
      expect(t.key).not.toBe(letterSoundTarget("p09").key);
    }
  });

  it("K/L 步骤7 跟读：readalongTargetsFromPrompt 与步骤5 命中同一资源 ID（代码层）", () => {
    for (const [lessonId, ipa, key] of [["p11", "/ɪd/", K_ID], ["p12", "/ɪp/", L_ID]]) {
      const q = byId[lessonId].practice.find((x) => x.type === "跟读");
      const targets = readalongTargetsFromPrompt(q.prompt, lessonId);
      const hit = targets.find((t) => t.ipa === ipa);
      expect(hit, `${lessonId} 跟读提示应含 ${ipa}`).toBeTruthy();
      expect(hit.key).toBe(key);
      expect(hit.kind).toBe(AUDIO_KIND.BLEND);
      expect(hit.key).toBe(phonicsTargetFromIpa(ipa, lessonId).key);
      expect(targets.some((t) => t.kind === AUDIO_KIND.LETTER_NAME)).toBe(false);
    }
  });

  it("修复后实际播放组合音 MP3，绝不调用 TTS 读出 id / ip（字母名称 /aɪ/ 根因）", () => {
    for (const [key, url] of [[K_ID, K_FILE], [L_ID, L_FILE]]) {
      const { FakeAudio, instances } = makeAudioImpl("ok");
      const speak = vi.fn(() => true);
      const onStatus = vi.fn();
      const t = { ...phonicsTargetFromIpa(key === K_ID ? "/ɪd/" : "/ɪp/"), key };
      const started = playLearningTarget(t, {
        manifest: pilotManifest, speak, onStatus, AudioImpl: FakeAudio,
      });
      expect(started).toBe(true);
      expect(instances).toHaveLength(1);
      expect(instances[0].url).toBe(url);
      expect(onStatus).toHaveBeenCalledWith(AUDIO_STATUS.PLAYING);
      expect(speak).not.toHaveBeenCalled();
      stopLearningAudio();
    }
  });

  it("I 字母名称 /aɪ/ 与 I 短元音 /ɪ/ 在代码层是两个不同映射，未被修复波及", () => {
    const name = letterNameTarget("p09");
    const sound = letterSoundTarget("p09");
    expect(name.kind).toBe(AUDIO_KIND.LETTER_NAME);
    expect(name.ipa).toBe("/aɪ/");
    expect(name.key).toBe("phonics.letterName.i");
    expect(sound.kind).toBe(AUDIO_KIND.LETTER_SOUND);
    expect(sound.ipa).toBe("/ɪ/");
    expect(sound.key).toBe("phonics.phoneme.i-short");
    expect(name.key).not.toBe(sound.key);
    expect(phonicsTargetFromIpa("/ɪ/").key).toBe(sound.key);
    expect(phonicsTargetFromIpa("/ɪ/").kind).toBe(AUDIO_KIND.LETTER_SOUND);
    expect(LETTER_NAME_SPOKEN.I).toBe("eye");
    expect(isSafeLetterNameText("eye")).toBe(true);
  });

  it("原有 B–L 字母名称与字母音映射、Aa /æ/、ed / bed 均未改动", () => {
    expect(getAudioEntry("phonics.p01.letterSound", pilotManifest).ipa).toBe("/æ/");
    expect(getAudioEntry("phonics.p01.letterName", pilotManifest).file)
      .toBe("phonics/p01/letter-name-a.mp3");
    for (const id of ["p02", "p03", "p04", "p05", "p06", "p07", "p08", "p09", "p10", "p11", "p12"]) {
      expect(phonemeAudioState(letterSoundTarget(id).key, pilotManifest)).toBe("confirmed");
      expect(getAudioEntry(letterNameTarget(id).key, pilotManifest).kind).toBe(AUDIO_KIND.LETTER_NAME);
    }
    // ed / bed 仍是原 TTS 兜底 blend：key 不变、清单仍无 MP3，播放路径不受本次修复影响。
    for (const [ipa, key, tts] of [["/ɛd/", "phonics.p02.ed", "ed"], ["/bɛd/", "phonics.p02.bed", "bed"]]) {
      const t = phonicsTargetFromIpa(ipa, "p02");
      expect(t.key).toBe(key);
      expect(t.kind).toBe(AUDIO_KIND.BLEND);
      expect(t.ttsText).toBe(tts);
      expect(getAudioEntry(key, pilotManifest)).toBeNull();
    }
  });

  it("如实记录：/p/ 音素仍为 pending 资源，本次范围不补，且不会误用字母名称", () => {
    const t = phonicsTargetFromIpa("/p/");
    expect(t.kind).toBe(AUDIO_KIND.LETTER_SOUND);
    expect(t.key).toBe("phonics.phoneme.p");
    expect(phonemeAudioState(t.key, pilotManifest)).toBe("pending");
    expect(t.ttsText).toBe("");
    expect(t.key).not.toBe(letterNameTarget("p10").key);
  });
});
