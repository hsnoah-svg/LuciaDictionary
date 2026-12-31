#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""地道英语口语屋 · A–L 字母名称 + 独立纯音素离线音频生成（方案 C 同源同法）

与已验收 27 条 MP3 完全同一音源/编码链路：
- Windows 自带 Microsoft Zira Desktop (en-US) 离线 SAPI，无付费 API、无网络调用。
- ffmpeg libmp3lame (imageio-ffmpeg 附带，仅开发期工具，不随站点分发) 64k/22050Hz/mono。
- 纯音素沿用 generate-audio-pilot.py 中 /æ/ 的「从真实单词裁切音素段 + 淡入淡出」方法，
  绝不把 IPA 文本交给 TTS、绝不用字母名称或例词整词冒充音素。

产物（全部为新增文件，不删除/不替换已有 27 条 MP3）：
  public/assets/audio/phonics/phonemes/<slug>.mp3       10 个独立音素（C/K 共用 /k/）
  public/assets/audio/phonics/letter-names/<letter>.mp3 11 个字母名称（A 沿用已验收 MP3）
  public/assets/audio-manifest.json                      追加 21 条 letterName/letterSound 登记
  verify/diag/al_audio_report.json                       客观声学参数与人工试听状态记录

人工试听：本脚本不做、也不宣称人工听音确认。每条音频的 humanListening 字段恒为
"pending-iphone-wechat"，由用户在 iPhone 微信真机听音确认后回填。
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
AUDIO = os.path.join(ROOT, "public", "assets", "audio")
PHONEME_DIR = os.path.join(AUDIO, "phonics", "phonemes")
NAME_DIR = os.path.join(AUDIO, "phonics", "letter-names")
MANIFEST = os.path.join(ROOT, "public", "assets", "audio-manifest.json")
WORKSPACE = r"C:/Users/Administrator/WorkBuddy/spaces/2026_12_19_19-25-20"
REPORT = os.path.join(WORKSPACE, "verify", "diag", "al_audio_report.json")
SAMPLE_RATE = 22050
VOICE_NAME = "Microsoft Zira Desktop"
FRAME = int(SAMPLE_RATE * 0.01)  # 10ms

# 纯音素：从离线 SAPI 合成的真实单词中裁出「元音起始之前」的辅音段，
# 或（元音音素）从真实单词中裁出稳定元音段并重复两次（与 /æ/ 一致）。
# 裁切区间来自 tools/analyze-phoneme-waves.py 的 10ms 帧 RMS/ZCR 实测。
PHONEMES = [
    # key, ipa, carrier, kind, frames, label
    ("b", "/b/", "bed", "consonant", (0, 5), "字母音 /b/（纯辅音，无 /ə/）"),
    ("k", "/k/", "cat", "consonant", (0, 10), "字母音 /k/（纯辅音，无 /ə/）"),
    ("d", "/d/", "dad", "consonant", (0, 5), "字母音 /d/（纯辅音，无 /ə/）"),
    ("e-short", "/ɛ/", "egg", "vowel", (1, 18), "短元音 /ɛ/"),
    ("f", "/f/", "fish", "consonant", (0, 14), "字母音 /f/（纯辅音，无 /ə/）"),
    ("g", "/ɡ/", "gum", "consonant", (0, 4), "字母音 /ɡ/（纯辅音，无 /ə/）"),
    ("h", "/h/", "hat", "consonant", (0, 7), "字母音 /h/（纯辅音，无 /ə/）"),
    ("i-short", "/ɪ/", "igloo", "vowel", (3, 13), "短元音 /ɪ/"),
    ("j-sound", "/dʒ/", "jam", "consonant", (0, 9), "字母音 /dʒ/（纯辅音，无 /ə/）"),
    ("l", "/l/", "leg", "consonant", (0, 9), "字母音 /l/（纯辅音，无 /ə/）"),
]

# 字母名称：SAPI 朗读单个大写字母（与已验收 letter-name-a.mp3 相同输入），
# 不加 capital / uppercase / lowercase，不追加例词。
LETTER_NAMES = [
    ("b", "B", "/biː/"), ("c", "C", "/siː/"), ("d", "D", "/diː/"),
    ("e", "E", "/iː/"), ("f", "F", "/ɛf/"), ("g", "G", "/dʒiː/"),
    ("h", "H", "/eɪtʃ/"), ("i", "I", "/aɪ/"), ("j", "J", "/dʒeɪ/"),
    ("k", "K", "/keɪ/"), ("l", "L", "/ɛl/"),
]

LETTER_OF_PHONEME = {
    "/b/": "Bb", "/k/": "Cc / Kk", "/d/": "Dd", "/ɛ/": "Ee", "/f/": "Ff",
    "/ɡ/": "Gg", "/h/": "Hh", "/ɪ/": "Ii", "/dʒ/": "Jj", "/l/": "Ll",
}


def synth(text, path):
    voice = win32com.client.Dispatch("SAPI.SpVoice")
    for item in voice.GetVoices():
        if VOICE_NAME in item.GetDescription():
            voice.Voice = item
            break
    else:
        raise RuntimeError("未找到英语语音 " + VOICE_NAME)
    voice.Rate = -1
    voice.Volume = 100
    stream = win32com.client.Dispatch("SAPI.SpFileStream")
    stream.Open(path, 3, False)
    voice.AudioOutputStream = stream
    voice.Speak(text, 0)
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


def rms(s):
    return math.sqrt(sum(x * x for x in s) / max(1, len(s)))


def zcr(s):
    if len(s) < 2:
        return 0
    return sum(1 for i in range(1, len(s)) if (s[i - 1] < 0) != (s[i] < 0)) / len(s)


def fade(samples, fade_ms=12):
    out = list(samples)
    n = min(len(out) // 2, int(SAMPLE_RATE * fade_ms / 1000))
    for i in range(n):
        k = i / max(1, n)
        out[i] = int(out[i] * k)
        out[-1 - i] = int(out[-1 - i] * k)
    return out


def trim_silence(samples, threshold=120):
    peak = max((abs(x) for x in samples), default=0)
    if peak == 0:
        return samples
    thr = max(threshold, peak * 0.02)
    active = [i for i, x in enumerate(samples) if abs(x) > thr]
    if not active:
        return samples
    return samples[max(0, active[0] - int(SAMPLE_RATE * 0.015)):
                   min(len(samples), active[-1] + int(SAMPLE_RATE * 0.025))]


def normalize(samples, target_peak):
    peak = max((abs(x) for x in samples), default=0)
    if peak == 0:
        return samples
    k = min(3.0, target_peak / peak)
    return [int(x * k) for x in samples]


def cut_consonant(samples, frames):
    """裁出元音起始之前的辅音段：只取指定 10ms 帧区间，不跨入元音。"""
    a, b = frames
    seg = samples[a * FRAME:b * FRAME]
    return fade(normalize(seg, 5200), fade_ms=8)


def cut_vowel(samples, frames):
    """与 /æ/ 相同：裁稳定元音段并重复两次，中间留静音。"""
    a, b = frames
    seg = samples[a * FRAME:b * FRAME]
    peak = max(rms(seg[i:i + FRAME]) for i in range(0, len(seg), FRAME)) if seg else 0
    seg = fade(normalize(seg, min(5200, peak * 1.15)), fade_ms=18)
    gap = [0] * int(SAMPLE_RATE * 0.24)
    return seg + gap + seg


def encode_mp3(wav_path, mp3_path):
    subprocess.run([
        imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
        "-i", wav_path, "-codec:a", "libmp3lame", "-b:a", "64k",
        "-ar", str(SAMPLE_RATE), "-ac", "1", mp3_path,
    ], check=True)


def main():
    os.makedirs(PHONEME_DIR, exist_ok=True)
    os.makedirs(NAME_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    manifest = json.load(open(MANIFEST, encoding="utf-8"))
    original_keys = set(manifest["entries"])
    assert len(original_keys) == 27, "已有 27 条 MP3 必须原样保留"

    rows = []
    with tempfile.TemporaryDirectory(prefix="al-audio-") as tmp:
        # 1) 10 个独立纯音素
        for slug, ipa, carrier, kind, frames, label in PHONEMES:
            wav = os.path.join(tmp, f"carrier-{slug}.wav")
            synth(carrier, wav)
            samples = trim_silence(read_wav(wav))
            seg = cut_consonant(samples, frames) if kind == "consonant" else cut_vowel(samples, frames)
            out_wav = os.path.join(tmp, f"phoneme-{slug}.wav")
            write_wav(out_wav, seg)
            rel = f"phonics/phonemes/{slug}.mp3"
            encode_mp3(out_wav, os.path.join(AUDIO, rel))
            key = f"phonics.phoneme.{slug}"
            dur = round(len(seg) / SAMPLE_RATE, 3)
            manifest["entries"][key] = {
                "file": rel, "label": label, "ipa": ipa,
                "kind": "letterSound", "durationSec": dur,
                "source": f"Windows SAPI Zira 离线合成真实单词 '{carrier}' 后裁出音素段（非 TTS 读 IPA、非字母名称、非例词整词）",
                "humanListening": "pending-iphone-wechat",
            }
            rows.append({
                "key": key, "letter": LETTER_OF_PHONEME[ipa], "ipa": ipa,
                "file": "/assets/audio/" + rel, "durationSec": dur,
                "peak": max(abs(x) for x in seg), "meanRms": round(rms(seg), 1),
                "meanZcr": round(zcr(seg), 3), "kind": kind, "carrier": carrier,
                "frameRange": list(frames),
                "source": f"离线 SAPI Zira 合成 '{carrier}' 裁切 + ffmpeg libmp3lame 64k/22050Hz/mono",
                "humanListening": "pending-iphone-wechat",
            })

        # 2) 11 个字母名称（A 沿用已验收 MP3，不重新生成）
        for slug, letter, ipa in LETTER_NAMES:
            wav = os.path.join(tmp, f"name-{slug}.wav")
            synth(letter, wav)
            samples = fade(trim_silence(read_wav(wav)), fade_ms=12)
            out_wav = os.path.join(tmp, f"name-{slug}-cut.wav")
            write_wav(out_wav, samples)
            rel = f"phonics/letter-names/{slug}.mp3"
            encode_mp3(out_wav, os.path.join(AUDIO, rel))
            key = f"phonics.letterName.{slug}"
            dur = round(len(samples) / SAMPLE_RATE, 3)
            manifest["entries"][key] = {
                "file": rel, "label": f"字母名称 {letter}", "ipa": ipa,
                "kind": "letterName", "durationSec": dur,
                "source": "Windows SAPI Zira 离线朗读单个大写字母（与已验收 letter-name-a.mp3 同源同法，无 capital、无例词）",
                "humanListening": "pending-iphone-wechat",
            }
            rows.append({
                "key": key, "letter": letter, "ipa": ipa,
                "file": "/assets/audio/" + rel, "durationSec": dur,
                "peak": max(abs(x) for x in samples), "meanRms": round(rms(samples), 1),
                "meanZcr": round(zcr(samples), 3), "kind": "letterName", "carrier": letter,
                "source": "离线 SAPI Zira 朗读单个大写字母 + ffmpeg libmp3lame 64k/22050Hz/mono",
                "humanListening": "pending-iphone-wechat",
            })

    # 3) 清单：保留原 27 条，追加 21 条；补充音素/字母名称来源说明
    assert original_keys.issubset(set(manifest["entries"]))
    manifest["source"]["letterNameNote"] = "A 沿用已验收 letter-name-a.mp3；B–L 由同一离线 SAPI Zira 朗读单个大写字母合成，输入不含 capital/uppercase/lowercase，不追加例词。"
    manifest["source"]["phonemeNote"] = "10 个独立音素沿用 /æ/ 的裁切法，从离线合成真实单词中裁出音素段；纯辅音在元音起始前截止，不额外添加 /ə/ 等元音；C /k/ 与 K /k/ 共用 phonics.phoneme.k。"
    manifest["source"]["humanListeningNote"] = "以上新增 21 条音频的 humanListening 均为 pending-iphone-wechat：尚未由 iPhone 微信真机人工听音确认，不得标记为通过。"
    with open(MANIFEST, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write("\n")
    with open(REPORT, "w", encoding="utf-8", newline="\n") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("generated", len(rows), "audio; manifest entries", len(manifest["entries"]))
    for r in rows:
        print(f"  {r['key']:32s} {r['ipa']:6s} {r['durationSec']:5.3f}s peak={r['peak']:5d} zcr={r['meanZcr']}")


if __name__ == "__main__":
    main()
