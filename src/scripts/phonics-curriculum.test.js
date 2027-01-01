import { describe, it, expect } from "vitest";
import data from "../../public/assets/phonics-curriculum.json";
import manifest from "../../public/assets/audio-manifest.json";
import {
  AUDIO_KIND,
  LETTER_COURSES,
  LETTER_NAME_IPA,
  LETTER_SOUND_IPA,
  letterNameTargets,
  letterSoundTarget,
  letterSoundTargets,
  phonemeAudioState,
  phonicsStepTarget,
  phonicsWordTarget,
  readalongTargetsFromPrompt,
} from "./learning-audio.js";

const ALL_IDS = LETTER_COURSES.map((c) => c.id);
const NEW_IDS = ALL_IDS.slice(3);
const byId = Object.fromEntries(data.detailed_lessons.map((l) => [l.id, l]));
const IPA = /^\/[^/]+\/$/;
const EIGHT = ["objectives", "terminology", "pronunciationGuide", "examples",
  "blending", "listening", "practice", "review"];

describe("自然拼读课程数据（A–L 十二个独立字母课）", () => {
  it("目录：p01–p12 为 A–L 详细课，p13–p30 仍为大纲", () => {
    expect(data.detailed_lessons.map((l) => l.id)).toEqual(ALL_IDS);
    const outline = data.units.flatMap((u) => u.lessons);
    expect(outline).toHaveLength(30);
    for (const id of ALL_IDS) {
      expect(outline.find((l) => l.id === id).status).toBe("detailed");
    }
    expect(outline.filter((l) => l.status === "detailed")).toHaveLength(12);
    expect(outline.filter((l) => l.status === "outline")).toHaveLength(18);
    expect(data.units[0].lessons.map((l) => l.letter)).toEqual(LETTER_COURSES.map((c) => c.letter));
    expect(data.units[0].lessons.map((l) => l.letterSoundIpa)).toEqual(
      LETTER_COURSES.map((c) => c.soundIpa),
    );
    expect(data.meta.version).toBe("0.4-sample-final");
  });

  it("十二课八大教学环节齐全且每课恰好一个字母", () => {
    for (const c of LETTER_COURSES) {
      const l = byId[c.id];
      expect(l.title).toBe(`Letter ${c.letter} ${c.letter.toLowerCase()}`);
      expect(l.titleZh).toContain("：");
      for (const k of EIGHT) expect(l[k]).toBeTruthy();
      expect(l.objectives.length).toBeGreaterThanOrEqual(3);
      expect(l.terminology.length).toBeGreaterThanOrEqual(3);
      expect(l.practice.length).toBeGreaterThanOrEqual(3);
      expect(l.review.length).toBeGreaterThanOrEqual(3);
      expect(l.blending.steps).toHaveLength(3);
      expect(l.blending.steps[0].letters).toBe(c.letter.toLowerCase());
      expect(l.blending.steps[0].sound).toBe(c.soundIpa);
      expect(l.reward).toEqual({ stars: 3, badge: "字母小达人" });
    }
  });

  it("p01–p03 已验收内容与 110c0e7 基线逐字段一致（另行校验）", () => {
    // 由 verify/build_phonics_a_l_curriculum.py 与提交前校验脚本做基线逐字段比对；
    // 此处锁定关键内容不退化。
    expect(byId.p01.titleZh).toBe("字母 A a：短音 /æ/");
    expect(byId.p02.titleZh).toBe("字母 B b：音 /b/");
    expect(byId.p03.titleZh).toBe("字母 C c：硬音 /k/ 与软音 /s/");
    expect(byId.p03.hardAndSoft.hard.sound).toBe("/k/");
    expect(byId.p03.hardAndSoft.soft.sound).toBe("/s/");
    expect(byId.p01.examples.map((e) => e.word)).toEqual(["apple", "ant", "cat", "map"]);
  });

  it("例词拼写、音标、音素一一对应，末步拼读与例词一致", () => {
    for (const id of ALL_IDS) {
      const l = byId[id];
      for (const ex of l.examples) {
        expect(ex.word).toMatch(/^[a-z]+$/);
        expect(ex.spellingLetters.join("")).toBe(ex.word);
        expect(ex.phonetic).toMatch(IPA);
        expect(ex.phonemes.length).toBeGreaterThanOrEqual(2);
        for (const p of ex.phonemes) expect(p).toMatch(IPA);
        expect(ex.cn.length).toBeGreaterThan(0);
        expect(ex.note.length).toBeGreaterThan(5);
      }
      const last = l.blending.steps[l.blending.steps.length - 1];
      const target = l.examples.find((e) => e.word === last.letters);
      expect(target, `${id} 拼读末步 ${last.letters} 应在例词中`).toBeTruthy();
      expect(last.sound.replace(/\//g, "")).toBe(
        target.phonemes.join("").replace(/\//g, ""),
      );
      for (const step of l.blending.steps) expect(step.sound).toMatch(IPA);
    }
  });

  it("音标规范：DRESS 用 /ɛ/，不出现英式 /ɒ/ 或把短 e 写成 /e/", () => {
    const json = JSON.stringify(NEW_IDS.map((id) => byId[id]));
    expect(json).not.toContain("ɒ");
    expect(json).not.toContain('"/e/"');
    expect(byId.p05.examples.find((e) => e.word === "egg").phonetic).toBe("/ɛɡ/");
    expect(byId.p09.examples.find((e) => e.word === "insect").phonetic).toBe("/ˈɪnsɛkt/");
  });

  it("教学准确性：C 硬/软音与 G 硬/软音规则不制造错误拼读规律", () => {
    expect(byId.p03.pronunciationGuide.rule).toContain("a、o、u");
    expect(byId.p03.pronunciationGuide.rule).toContain("e、i、y");
    expect(byId.p03.hardAndSoft.scope).toContain("后续在");
    const g = byId.p07.pronunciationGuide.rule;
    expect(g).toContain("软音 /dʒ/");
    expect(g).toContain("girl、gift、give");
    expect(g).toContain("不能只按后面字母硬套");
    expect(byId.p11.pronunciationGuide.rule).toContain("kn");
  });

  it("听音辨音与互动练习答案必须存在于选项且与例词一致", () => {
    for (const id of ALL_IDS) {
      const l = byId[id];
      const words = new Set(l.examples.map((e) => e.word));
      expect(l.listening.options).toContain(l.listening.answer);
      expect(words.has(l.listening.answer), `${id} 听音答案应为例词`).toBe(true);
      for (const q of l.practice) {
        expect(typeof q.type).toBe("string");
        expect(typeof q.prompt).toBe("string");
        if (q.type === "跟读") {
          expect(q.prompt).toContain("跟着读");
          expect(q.tip.length).toBeGreaterThan(4);
          continue;
        }
        if (!Array.isArray(q.options)) {
          expect(q.answer).toBeTruthy();
          continue;
        }
        if (Array.isArray(q.answer)) {
          for (const a of q.answer) expect(q.options).toContain(a);
          continue;
        }
        if (q.answer && typeof q.answer === "object") {
          const grouped = Object.values(q.answer).flat();
          expect(grouped.slice().sort()).toEqual(q.options.slice().sort());
          continue;
        }
        expect(q.options).toContain(q.answer);
        if (q.type === "听音选词" && NEW_IDS.includes(id)) {
          expect(words.has(q.answer), `${id} 听音选词答案应为例词`).toBe(true);
        }
        if (q.type === "听音选字母") expect(q.answer).toMatch(/^[A-Z] [a-z]$/);
      }
    }
  });
});

describe("A–L 音频资源映射（检查实际 key/kind，而非界面音标文字）", () => {
  it("Letter Name 映射表：12 个字母各一个独立目标，名称 IPA 与课程一致，TTS 文本无 capital", () => {
    for (const c of LETTER_COURSES) {
      const names = letterNameTargets(c.id);
      expect(names).toHaveLength(1);
      const t = names[0];
      expect(t.kind).toBe(AUDIO_KIND.LETTER_NAME);
      expect(t.ipa).toBe(LETTER_NAME_IPA[c.letter]);
      expect(t.ipa).toBe(c.nameIpa);
      expect(t.ttsText).not.toBe(c.letter); // 不再是孤立大写字母
      expect(t.ttsText).not.toMatch(/capital|uppercase|lowercase/i);
      expect(t.key).toBe(
        c.id === "p01" ? "phonics.p01.letterName" : `phonics.letterName.${c.letter.toLowerCase()}`,
      );
      const entry = manifest.entries[t.key];
      expect(entry).toBeTruthy();
      expect(entry.kind).toBe(AUDIO_KIND.LETTER_NAME);
      expect(entry.ipa).toBe(c.nameIpa);
      expect(entry.file).toMatch(/\.mp3$/);
      // A 沿用已验收 MP3（27 条之一，无新登记字段）；B–L 为新增且明确标注人工听音待确认
      if (c.id !== "p01") expect(entry.humanListening).toBe("pending-iphone-wechat");
    }
  });

  it("Letter Sound 映射表：12 个字母音各一个独立音素键，绝不与例词/名称共用", () => {
    const wordKeys = new Set(
      ALL_IDS.flatMap((id) => byId[id].examples.map((e) => phonicsWordTarget(e.word, id).key)),
    );
    const nameKeys = new Set(LETTER_COURSES.map((c) => letterNameTargets(c.id)[0].key));
    for (const c of LETTER_COURSES) {
      const sounds = letterSoundTargets(c.id);
      expect(sounds).toHaveLength(1);
      const t = sounds[0];
      expect(t.kind).toBe(AUDIO_KIND.LETTER_SOUND);
      expect(t.ipa).toBe(LETTER_SOUND_IPA[c.letter]);
      expect(t.ipa).toBe(c.soundIpa);
      expect(t.ttsText).toBe("");
      expect(wordKeys.has(t.key)).toBe(false);
      expect(nameKeys.has(t.key)).toBe(false);
    }
    expect(new Set(LETTER_COURSES.map((c) => letterSoundTarget(c.id).key)).size).toBe(11);
    // C 与 K 同为 /k/，共用同一个音素录音键
    expect(letterSoundTarget("p03").key).toBe(letterSoundTarget("p11").key);
  });

  it("Example Word 音频映射：按课与单词生成稳定键，p01 四个 MP3 键保留", () => {
    for (const id of ALL_IDS) {
      for (const ex of byId[id].examples) {
        const t = phonicsWordTarget(ex.word, id);
        expect(t.kind).toBe(AUDIO_KIND.WORD);
        expect(t.ttsText).toBe(ex.word);
        expect(t.key).toBe(`phonics.${id}.${ex.word}`);
      }
    }
    for (const key of ["phonics.p01.apple", "phonics.p01.ant", "phonics.p01.cat", "phonics.p01.map"]) {
      expect(manifest.entries[key]).toBeTruthy();
    }
  });

  it("步骤5音素音频映射：单字母步骤指向 letterSound，播放参数不含例词", () => {
    const bannedWords = ["ball", "cat", "dog", "fish", "hat", "jam", "leg", "dad", "fan", "pig"];
    for (const c of LETTER_COURSES) {
      const steps = byId[c.id].blending.steps;
      const first = phonicsStepTarget(steps[0], c.id);
      expect(first.kind).toBe(AUDIO_KIND.LETTER_SOUND);
      expect(first.ipa).toBe(c.soundIpa);
      expect(first.key).toBe(letterSoundTarget(c.id).key);
      expect(first.ttsText).toBe("");
      expect(bannedWords).not.toContain(first.ttsText);
      for (const s of steps.slice(1)) {
        const t = phonicsStepTarget(s, c.id);
        expect(t.kind).toBe(AUDIO_KIND.BLEND);
        expect(t.ttsText).toBe(s.letters);
        expect(t.ttsText).not.toBe(s.sound.replace(/\//g, ""));
      }
    }
  });

  it("十二个字母音全部有独立登记的音素录音，但人工听音确认状态仍为 pending（不得标记通过）", () => {
    expect(phonemeAudioState("phonics.p01.letterSound", manifest)).toBe("confirmed");
    const soundKeys = new Set();
    for (const c of LETTER_COURSES.slice(1)) {
      const key = letterSoundTarget(c.id).key;
      soundKeys.add(key);
      expect(phonemeAudioState(key, manifest)).toBe("confirmed");
      const entry = manifest.entries[key];
      expect(entry.kind).toBe(AUDIO_KIND.LETTER_SOUND);
      expect(entry.ipa).toBe(c.soundIpa);
      expect(entry.file).toMatch(/^phonics\/phonemes\/.+\.mp3$/);
      expect(entry.source).toMatch(/裁/);
      expect(entry.durationSec).toBeGreaterThan(0);
      // 资源已登记 ≠ 人工听音通过；真机听声仍待用户确认
      expect(entry.humanListening).toBe("pending-iphone-wechat");
    }
    expect(soundKeys.size).toBe(10); // 10 个独立音素资源，C/K 共用 /k/
    expect(Object.keys(manifest.entries)).toHaveLength(50); // 原 27 条 + 21 条 A–L 新增 + 2 条 K/L 组合音
    expect(manifest.entries["phonics.blend.p11.id"].kind).toBe("blend");
    expect(manifest.entries["phonics.blend.p12.ip"].kind).toBe("blend");
    for (const key of ["phonics.p01.letterName", "phonics.p01.letterSound", "phonics.p01.at", "phonics.p01.cat", "conversation.t01.01"]) {
      expect(manifest.entries[key]).toBeTruthy();
    }
  });

  it("跟读提示能解析出可朗读目标，且不把 IPA 字符交给 TTS", () => {
    for (const id of ALL_IDS) {
      const l = byId[id];
      for (const q of l.practice.filter((x) => x.type === "跟读")) {
        const targets = readalongTargetsFromPrompt(q.prompt, id);
        expect(targets.length).toBeGreaterThanOrEqual(2);
        for (const t of targets) {
          if (t.kind === AUDIO_KIND.LETTER_SOUND) expect(t.ttsText).toBe("");
          else expect(t.ttsText).toMatch(/^[a-z' -]+$/i);
          expect(t.ttsText).not.toBe(id);
        }
        const lastStep = l.blending.steps[l.blending.steps.length - 1];
        expect(targets[targets.length - 1].ttsText).toBe(lastStep.letters);
      }
    }
  });
});
