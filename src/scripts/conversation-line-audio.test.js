import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { conversationLineTarget, getAudioEntry, setAudioManifest } from "./learning-audio.js";

const ROOT = path.resolve(process.cwd());
const curriculum = JSON.parse(
  fs.readFileSync(path.join(ROOT, "public/assets/conversation-curriculum.json"), "utf8"),
);
const manifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, "public/assets/audio-manifest.json"), "utf8"),
);

const TOPICS = ["t01", "t05"];

function linesOf(topicId) {
  const topic = curriculum.detailed_topics.find((t) => t.id === topicId);
  return topic.dialogue.map((d) => d.en);
}

describe("conversationLineTarget 稳定 key", () => {
  it("按主题与 1-based 序号生成唯一 key", () => {
    expect(conversationLineTarget("t01", 1, "Hi!").key).toBe("conversation.t01.01");
    expect(conversationLineTarget("t05", 10, "Bye!").key).toBe("conversation.t05.10");
    expect(conversationLineTarget("t01", 2, "x").key).not.toBe(
      conversationLineTarget("t01", 1, "x").key,
    );
  });

  it("保留原句作为 TTS 降级文本，不改写", () => {
    const text = "Hi! I'm Lily. What's your name?";
    expect(conversationLineTarget("t01", 1, text).ttsText).toBe(text);
  });

  it("非法参数返回 null", () => {
    expect(conversationLineTarget("", 1, "x")).toBeNull();
    expect(conversationLineTarget("t01", 0, "x")).toBeNull();
    expect(conversationLineTarget("t01", NaN, "x")).toBeNull();
  });
});

describe("20 句固定口语原文 / manifest / MP3 一一对应", () => {
  it("t01 与 t05 各 10 句，顺序与原文一致", () => {
    for (const id of TOPICS) {
      const lines = linesOf(id);
      expect(lines).toHaveLength(10);
      lines.forEach((text, i) => {
        const key = conversationLineTarget(id, i + 1, text).key;
        const entry = manifest.entries[key];
        expect(entry, `${key} 未登记`).toBeTruthy();
        expect(entry.text).toBe(text);
        expect(entry.lineIndex).toBe(i + 1);
        expect(entry.topicId).toBe(id);
        expect(entry.kind).toBe("conversationLine");
      });
    }
  });

  it("manifest 中 20 个文件均存在且路径唯一", () => {
    const files = [];
    for (const id of TOPICS) {
      linesOf(id).forEach((text, i) => {
        const key = conversationLineTarget(id, i + 1, text).key;
        const entry = manifest.entries[key];
        const file = path.join(ROOT, "public/assets/audio", entry.file);
        expect(fs.existsSync(file), `${entry.file} 不存在`).toBe(true);
        expect(fs.statSync(file).size).toBeGreaterThan(1000);
        files.push(entry.file);
      });
    }
    expect(new Set(files).size).toBe(20);
  });

  it("无重复、漏句或错配：20 个 key 与 20 句原文完全对应", () => {
    const keys = Object.keys(manifest.entries).filter((k) =>
      k.startsWith("conversation."),
    );
    expect(keys).toHaveLength(20);
    const expected = TOPICS.flatMap((id) =>
      linesOf(id).map((_, i) => conversationLineTarget(id, i + 1, "").key),
    );
    expect(keys.slice().sort()).toEqual(expected.slice().sort());
  });

  it("既有 Aa 试点 7 条未被覆盖或删除", () => {
    for (const key of [
      "phonics.p01.letterName",
      "phonics.p01.letterSound",
      "phonics.p01.at",
      "phonics.p01.cat",
      "phonics.p01.ant",
      "phonics.p01.map",
      "phonics.p01.apple",
    ]) {
      expect(manifest.entries[key], key).toBeTruthy();
    }
  });

  it("getAudioEntry 能按目标 key 取到条目", () => {
    setAudioManifest(manifest);
    const target = conversationLineTarget("t01", 1, linesOf("t01")[0]);
    expect(getAudioEntry(target.key)?.file).toBe("conversation/t01/t01-01.mp3");
    expect(getAudioEntry("conversation.t99.99")).toBeNull();
    setAudioManifest(null);
  });
});
