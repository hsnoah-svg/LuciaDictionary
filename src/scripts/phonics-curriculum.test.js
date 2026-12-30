import { describe, it, expect } from "vitest";
import data from "../../public/assets/phonics-curriculum.json";
import {
  letterNameTargets,
  letterSoundTargets,
  phonicsStepTarget,
  readalongTargetsFromPrompt,
} from "./learning-audio.js";

const ALL_IDS = ["p01", "p02", "p03", "p04", "p05", "p06"];
const NEW_IDS = ["p04", "p05", "p06"];
const byId = Object.fromEntries(data.detailed_lessons.map((l) => [l.id, l]));
const IPA = /^\/[^/]+\/$/;

describe("自然拼读课程数据（iOS 第一批 p04–p06）", () => {
  it("目录：p01–p06 为详细课程，p07–p24 仍为大纲", () => {
    expect(data.detailed_lessons.map((l) => l.id)).toEqual(ALL_IDS);
    const outline = data.units.flatMap((u) => u.lessons);
    expect(outline).toHaveLength(24);
    for (const id of ALL_IDS) {
      expect(outline.find((l) => l.id === id).status).toBe("detailed");
    }
    expect(outline.filter((l) => l.status === "detailed")).toHaveLength(6);
    expect(outline.filter((l) => l.status === "outline")).toHaveLength(18);
  });

  it("p04–p06 每课八大教学环节齐全且非空", () => {
    for (const id of NEW_IDS) {
      const l = byId[id];
      expect(l.titleZh).toContain("：");
      expect(l.objectives.length).toBeGreaterThanOrEqual(3);
      expect(l.terminology.length).toBeGreaterThanOrEqual(3);
      for (const key of ["letterName", "letterSound", "mouthTip", "compare"]) {
        expect(typeof l.pronunciationGuide[key]).toBe("string");
        expect(l.pronunciationGuide[key].length).toBeGreaterThan(8);
      }
      expect(l.examples.length).toBeGreaterThanOrEqual(4);
      expect(l.blending.concept.length).toBeGreaterThan(5);
      expect(l.blending.steps).toHaveLength(3);
      expect(l.listening.prompt).toContain("听");
      expect(l.listening.explainRight.length).toBeGreaterThan(5);
      expect(l.listening.explainWrong.length).toBeGreaterThan(5);
      expect(l.practice.length).toBeGreaterThanOrEqual(3);
      expect(l.review.length).toBeGreaterThanOrEqual(3);
      expect(l.reward).toEqual({ stars: 3, badge: "字母小达人" });
    }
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
    // p04–p06 新例词：本批内不重复，也不与 p01–p03 已验收例词重复
    const oldWords = new Set(
      ["p01", "p02", "p03"].flatMap((id) => byId[id].examples.map((e) => e.word)),
    );
    const newWords = NEW_IDS.flatMap((id) => byId[id].examples.map((e) => e.word));
    expect(new Set(newWords).size).toBe(newWords.length);
    for (const w of newWords) expect(oldWords.has(w)).toBe(false);
  });

  it("音标规范：DRESS 用 /ɛ/，不出现英式 /ɒ/ 或把短 e 写成 /e/", () => {
    const json = JSON.stringify(NEW_IDS.map((id) => byId[id]));
    expect(json).not.toContain("ɒ");
    expect(json).not.toContain('"/e/"');
    expect(json).not.toContain("ɑː");
    // 本批短元音只用 /ɛ/ /ɪ/ /æ/ /ʌ/ /ɑ/
    expect(byId.p04.examples.find((e) => e.word === "egg").phonetic).toBe("/ɛɡ/");
    expect(byId.p05.examples.find((e) => e.word === "insect").phonetic).toBe(
      "/ˈɪnsɛkt/",
    );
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
        // p02 的「对比辨音」是无选项的口头题（answer 为音素），不属于点选判分
        if (!Array.isArray(q.options)) {
          expect(q.answer).toBeTruthy();
          continue;
        }
        if (Array.isArray(q.answer)) {
          for (const a of q.answer) expect(q.options).toContain(a);
          expect(q.answer.length).toBeLessThan(q.options.length);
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
        if (q.type === "听音选字母") {
          expect(q.answer).toMatch(/^[A-Z] [a-z]$/);
        }
      }
    }
  });

  it("p04–p06 字母名称与字母音走统一目标：3 个名称 + 3 个字母音，TTS 文本不含 IPA", () => {
    const expected = {
      p04: { names: ["D", "E", "F"], sounds: ["/d/", "/ɛ/", "/f/"] },
      p05: { names: ["G", "H", "I"], sounds: ["/ɡ/", "/h/", "/ɪ/"] },
      p06: { names: ["J", "K", "L"], sounds: ["/dʒ/", "/k/", "/l/"] },
    };
    for (const id of NEW_IDS) {
      const names = letterNameTargets(id);
      expect(names.map((t) => t.ttsText)).toEqual(expected[id].names);
      for (const t of names) {
        expect(t.key).toBe(`phonics.${id}.letterName.${t.ttsText.toLowerCase()}`);
        expect(t.ariaLabel).toContain("字母名称");
      }
      const sounds = letterSoundTargets(id);
      expect(sounds.map((t) => t.ipa)).toEqual(expected[id].sounds);
      for (const t of sounds) {
        expect(t.kind).toBe("letterSound");
        expect(t.ttsText).toMatch(/^[a-z]+$/);
        expect(t.ttsText).not.toBe(t.ipa.replace(/\//g, ""));
        expect(t.ariaLabel).toContain(t.ipa);
      }
    }
  });

  it("拼读步骤不把 IPA 字符交给 TTS，跟读提示能解析出可朗读目标", () => {
    for (const id of ALL_IDS) {
      const l = byId[id];
      for (const step of l.blending.steps) {
        const t = phonicsStepTarget(step, id);
        expect(t).toBeTruthy();
        expect(t.ttsText).toMatch(/^[a-z' -]+$/i);
        expect(t.ttsText).not.toBe(step.sound.replace(/\//g, ""));
        if (step.letters.length === 1) expect(t.ariaLabel).toContain(step.sound);
      }
      const readalongs = l.practice.filter((q) => q.type === "跟读");
      expect(readalongs.length).toBeGreaterThanOrEqual(1);
      for (const q of readalongs) {
        const targets = readalongTargetsFromPrompt(q.prompt, id);
        expect(targets.length).toBeGreaterThanOrEqual(2);
        for (const t of targets) {
          expect(t.ttsText).toMatch(/^[a-z' -]+$/i);
          expect(t.ttsText).not.toBe(id);
        }
        const lastStep = l.blending.steps[l.blending.steps.length - 1];
        expect(targets[targets.length - 1].ttsText).toBe(lastStep.letters);
      }
    }
  });
});
