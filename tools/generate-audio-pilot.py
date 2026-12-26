#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""地道英语口语屋 · Aa 小规模音频试点生成脚本（方案 C）

仅用于开发期离线生成核心固定内容 MP3：
- 语音引擎：Windows 自带 Microsoft Zira Desktop (en-US)，本机离线 SAPI，无付费 API、无调用费用。
- 编码工具：imageio-ffmpeg 附带的 ffmpeg (libmp3lame)，仅开发期使用，不随站点分发。
- 短元音 /æ/ 不能由系统语音直接合成，也不得使用字母名称 A（/eɪ/）冒充；
  本脚本从真实单词 "at" 的元音段裁切并平滑淡入淡出，生成两次重复的独立 /æ/ 音频。

生成的 WAV 中间文件仅存放在系统临时目录，不进入仓库；仓库仅保留 MP3 与清单。
"""

import json
import math
import os
import struct
import subprocess
import tempfile
import wave

import imageio_ffmpeg
import win32com.client

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "assets", "audio", "phonics", "p01")
MANIFEST_PATH = os.path.join(ROOT, "public", "assets", "audio-manifest.json")
SAMPLE_RATE = 22050
VOICE_NAME = "Microsoft Zira Desktop"


def synth_wav(text, path):
    voice = win32com.client.Dispatch("SAPI.SpVoice")
    for item in voice.GetVoices():
        if VOICE_NAME in item.GetDescription():
            voice.Voice = item
            break
    else:
        raise RuntimeError("未找到英语语音 " + VOICE_NAME)
    voice.Rate = -1  # 略慢，适合小学生
    voice.Volume = 100
    stream = win32com.client.Dispatch("SAPI.SpFileStream")
    stream.Open(path, 3, False)  # SSFMCreateForWrite
    voice.AudioOutputStream = stream
    voice.Speak(text, 0)  # 同步
    stream.Close()


def read_wav(path):
    with wave.open(path, "rb") as w:
        assert w.getframerate() == SAMPLE_RATE and w.getnchannels() == 1
        raw = w.readframes(w.getnframes())
    return list(struct.unpack("<" + "h" * (len(raw) // 2), raw))


def write_wav(path, samples):
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes(struct.pack("<" + "h" * len(samples), *samples))


def rms(samples):
    return math.sqrt(sum(x * x for x in samples) / max(1, len(samples)))


def fade(samples, fade_ms=12):
    n = min(len(samples) // 2, int(SAMPLE_RATE * fade_ms / 1000))
    for i in range(n):
        k = i / max(1, n)
        samples[i] = int(samples[i] * k)
        samples[-1 - i] = int(samples[-1 - i] * k)
    return samples


def trim_silence(samples, threshold=120):
    peak = max((abs(x) for x in samples), default=0)
    if peak == 0:
        return samples
    thr = max(threshold, peak * 0.02)
    active = [i for i, x in enumerate(samples) if abs(x) > thr]
    if not active:
        return samples
    start = max(0, active[0] - int(SAMPLE_RATE * 0.015))
    end = min(len(samples), active[-1] + int(SAMPLE_RATE * 0.025))
    return fade(samples[start:end])


def extract_short_ae(at_samples):
    """从 'at' 的元音段裁出短元音 /æ/，避免把 /t/ 尾爆破带进去。"""
    samples = trim_silence(at_samples)
    frame = int(SAMPLE_RATE * 0.01)  # 10ms
    energies = [
        rms(samples[i : i + frame]) for i in range(0, len(samples), frame)
    ]
    peak = max(energies) if energies else 0
    # 找到第一个稳定高能量区（元音），直到能量明显回落（/t/ 前的收尾）
    start_idx = next(
        (i for i, e in enumerate(energies) if e >= peak * 0.35), 0
    )
    end_idx = start_idx + 1
    while end_idx < len(energies) and energies[end_idx] >= peak * 0.22:
        end_idx += 1
    start = max(0, start_idx * frame)
    end = min(len(samples), end_idx * frame)
    vowel = fade(samples[start:end], fade_ms=18)
    gap = [0] * int(SAMPLE_RATE * 0.24)
    return vowel + gap + vowel


def encode_mp3(wav_path, mp3_path):
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        wav_path,
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "64k",
        "-ar",
        str(SAMPLE_RATE),
        "-ac",
        "1",
        mp3_path,
    ]
    subprocess.run(cmd, check=True)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="kids-audio-pilot-") as tmp:
        source_texts = {
            "letter-name-a": "A",
            "at": "at",
            "cat": "cat",
            "ant": "ant",
            "map": "map",
        }
        wavs = {}
        for name, text in source_texts.items():
            wav_path = os.path.join(tmp, name + ".wav")
            synth_wav(text, wav_path)
            wavs[name] = trim_silence(read_wav(wav_path))

        # 短元音 /æ/ 取自真实单词 at 的元音段，绝不使用字母名称 A 的音频。
        wavs["letter-sound-ae"] = extract_short_ae(wavs["at"])

        entries = {}
        specs = [
            ("letter-name-a", "phonics.p01.letterName", "字母名称 A", "/eɪ/", "letterName"),
            ("letter-sound-ae", "phonics.p01.letterSound", "短元音 /æ/", "/æ/", "letterSound"),
            ("at", "phonics.p01.at", "拼读 at", "/æt/", "blend"),
            ("cat", "phonics.p01.cat", "单词 cat", "/kæt/", "word"),
            ("ant", "phonics.p01.ant", "单词 ant", "/ænt/", "word"),
            ("map", "phonics.p01.map", "单词 map", "/mæp/", "word"),
        ]
        for filename, key, label, ipa, kind in specs:
            wav_path = os.path.join(tmp, filename + ".wav")
            mp3_path = os.path.join(OUT_DIR, filename + ".mp3")
            write_wav(wav_path, wavs[filename])
            encode_mp3(wav_path, mp3_path)
            dur = len(wavs[filename]) / SAMPLE_RATE
            entries[key] = {
                "file": "phonics/p01/" + filename + ".mp3",
                "label": label,
                "ipa": ipa,
                "kind": kind,
                "durationSec": round(dur, 2),
            }
            print(f"{key:28s} {filename + '.mp3':22s} {dur:.2f}s  {os.path.getsize(mp3_path)}B")

        assert (
            entries["phonics.p01.letterSound"]["durationSec"]
            != entries["phonics.p01.letterName"]["durationSec"]
        ), "字母音与字母名称音频不得相同"

        manifest = {
            "version": "1.0.0",
            "scope": "scheme-c-pilot-Aa",
            "basePath": "/assets/audio/",
            "format": "mp3",
            "source": {
                "engine": "Windows SAPI Microsoft Zira Desktop (en-US), offline",
                "encoder": "ffmpeg libmp3lame (dev tool only)",
                "licenseNote": "本机离线合成，无付费 API、无调用费用、无音频输出限制；引擎不随项目分发。",
                "reviewStatus": "待人工听审（尤其 /æ/ 与 /eɪ/ 区分）",
            },
            "entries": entries,
        }
        with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print("manifest:", MANIFEST_PATH)


if __name__ == "__main__":
    main()
