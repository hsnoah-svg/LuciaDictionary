#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""地道英语口语屋 · 批次A：apple 固定单词发音 MP3 生成脚本（方案 C）

复用 tools/generate-audio-pilot.py 的离线语音/编码工具链，仅新增一个条目：
- 语音引擎：Windows 自带 Microsoft Zira Desktop (en-US)，本机离线 SAPI，无付费 API。
- 编码工具：imageio-ffmpeg 附带的 ffmpeg (libmp3lame)，仅开发期使用，不随站点分发。
- 输入文本就是完整单词 "apple"，由语音引擎自然合成整词，不是音素拼接，
  不是 /æ/ 短元音片段，也不是字母名称 A（/eɪ/）。
- 只合并写入 manifest 的 phonics.p01.apple 条目，绝不重写或删除既有条目。
"""

import importlib.util
import json
import os
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PILOT = os.path.join(ROOT, "tools", "generate-audio-pilot.py")
OUT_DIR = os.path.join(ROOT, "public", "assets", "audio", "phonics", "p01")
MANIFEST_PATH = os.path.join(ROOT, "public", "assets", "audio-manifest.json")

spec = importlib.util.spec_from_file_location("audio_pilot", PILOT)
pilot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)

WORD = "apple"
KEY = "phonics.p01.apple"
FILENAME = "apple.mp3"


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="kids-audio-apple-") as tmp:
        wav_path = os.path.join(tmp, WORD + ".wav")
        pilot.synth_wav(WORD, wav_path)
        samples = pilot.trim_silence(pilot.read_wav(wav_path))
        assert samples, "apple 音频为空"
        pilot.write_wav(wav_path, samples)
        mp3_path = os.path.join(OUT_DIR, FILENAME)
        pilot.encode_mp3(wav_path, mp3_path)
        duration = len(samples) / pilot.SAMPLE_RATE

    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)
    assert KEY not in manifest["entries"], "manifest 已存在该条目，请先人工确认"
    manifest["entries"][KEY] = {
        "file": "phonics/p01/" + FILENAME,
        "label": "单词 apple",
        "ipa": "/ˈæpəl/",
        "kind": "word",
        "durationSec": round(duration, 2),
    }
    # 追加来源说明，不改既有条目与既有字段语义
    manifest["source"]["appleNote"] = (
        "apple 由 Windows SAPI Zira 直接朗读完整单词 'apple' 合成；"
        "非音素拼接、非 /æ/ 片段、非字母名称 A。"
    )
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"key       : {KEY}")
    print(f"file      : {OUT_DIR}/{FILENAME}")
    print(f"text      : {WORD} (完整单词)")
    print(f"sampleRate: {pilot.SAMPLE_RATE} Hz, mono, 16-bit WAV -> libmp3lame 64k MP3")
    print(f"duration  : {duration:.2f}s")
    print(f"size      : {os.path.getsize(os.path.join(OUT_DIR, FILENAME))} bytes")
    print(f"entries   : {len(manifest['entries'])}")


if __name__ == "__main__":
    main()
