#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""地道英语口语屋 · 批次B：t01 / t05 固定口语 20 句 MP3 小批试点

复用 tools/generate-audio-pilot.py 的离线语音/编码工具链。
- 原句来源：public/assets/conversation-curriculum.json 的 detailed_topics
  (t01 Introducing Myself / t05 At the Restaurant) 的 dialogue[].en，
  逐字读取、不改写、不增删、不改顺序。
- 语音引擎：Windows 自带 Microsoft Zira Desktop (en-US)，本机离线 SAPI，无付费 API。
- 编码工具：imageio-ffmpeg 附带的 ffmpeg (libmp3lame)，仅开发期使用，不随站点分发。
- 每句单独合成、单独裁剪首尾静音、单独编码为一个 MP3；不合并、不串音。
- manifest 只合并登记 conversation.tXX.NN 条目，保留既有条目。
- 生成的 WAV 中间文件仅存系统临时目录，不进入仓库。

授权/分发说明：语音引擎为 Windows 操作系统自带组件，仅在本机离线调用；
仓库与部署产物只含合成得到的 MP3，不含引擎、可执行程序或任何密钥；
无付费 API、无按量计费服务、无调用费用，无额外音频输出授权限制。
"""

import importlib.util
import json
import os
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PILOT = os.path.join(ROOT, "tools", "generate-audio-pilot.py")
CURRICULUM = os.path.join(ROOT, "public", "assets", "conversation-curriculum.json")
AUDIO_ROOT = os.path.join(ROOT, "public", "assets", "audio")
MANIFEST_PATH = os.path.join(ROOT, "public", "assets", "audio-manifest.json")
TOPICS = ["t01", "t05"]

spec = importlib.util.spec_from_file_location("audio_pilot", PILOT)
pilot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)


def topic_lines():
    with open(CURRICULUM, "r", encoding="utf-8") as f:
        data = json.load(f)
    by_id = {t["id"]: t for t in data["detailed_topics"]}
    result = {}
    for topic_id in TOPICS:
        topic = by_id[topic_id]
        lines = [line["en"] for line in topic["dialogue"]]
        assert len(lines) == 10, f"{topic_id} 句数应为 10，实际 {len(lines)}"
        result[topic_id] = {"title": topic["title"], "lines": lines}
    return result


def manifest_key(topic_id, i):
    return f"conversation.{topic_id}.{i + 1:02d}"


def main():
    topics = topic_lines()
    entries = {}
    specs = []
    for topic_id in TOPICS:
        out_dir = os.path.join(AUDIO_ROOT, "conversation", topic_id)
        os.makedirs(out_dir, exist_ok=True)
        for i, text in enumerate(topics[topic_id]["lines"]):
            name = f"{topic_id}-{i + 1:02d}.mp3"
            specs.append({
                "topicId": topic_id,
                "index": i,
                "text": text,
                "name": name,
                "file": f"conversation/{topic_id}/{name}",
                "out": os.path.join(out_dir, name),
                "key": manifest_key(topic_id, i),
            })

    with tempfile.TemporaryDirectory(prefix="kids-audio-conversation-") as tmp:
        for s in specs:
            wav_path = os.path.join(tmp, s["name"].replace(".mp3", ".wav"))
            pilot.synth_wav(s["text"], wav_path)
            samples = pilot.trim_silence(pilot.read_wav(wav_path))
            assert samples, f"音频为空: {s['key']}"
            pilot.write_wav(wav_path, samples)
            pilot.encode_mp3(wav_path, s["out"])
            duration = len(samples) / pilot.SAMPLE_RATE
            entries[s["key"]] = {
                "file": s["file"],
                "text": s["text"],
                "label": f"{topics[s['topicId']]['title']} 第 {s['index'] + 1} 句",
                "kind": "conversationLine",
                "topicId": s["topicId"],
                "lineIndex": s["index"] + 1,
                "durationSec": round(duration, 2),
            }
            print(f"{s['key']:24s} {s['name']:12s} {duration:5.2f}s "
                  f"{os.path.getsize(s['out']):6d}B  {s['text']}")

    # 逐字核对：manifest text 必须与项目正式原句完全一致
    assert len(entries) == 20
    for topic_id in TOPICS:
        for i, text in enumerate(topics[topic_id]["lines"]):
            e = entries[manifest_key(topic_id, i)]
            assert e["text"] == text, f"原文不一致: {e['key']}"
            assert e["lineIndex"] == i + 1
            assert os.path.isfile(os.path.join(AUDIO_ROOT, e["file"]))

    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)
    for key in entries:
        assert key not in manifest["entries"], f"manifest 已有条目 {key}"
    manifest["entries"].update(entries)
    manifest["source"]["conversationNote"] = (
        "t01/t05 20 句由 Windows SAPI Zira 逐句朗读 v0.4 冻结原句合成，"
        "每句一个独立 MP3；原句逐字取自 conversation-curriculum.json。"
    )
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"\nmanifest entries: {len(manifest['entries'])} (新增 20 句)")
    print(f"sampleRate: {pilot.SAMPLE_RATE} Hz, mono, 16-bit WAV -> libmp3lame 64k MP3")


if __name__ == "__main__":
    main()
