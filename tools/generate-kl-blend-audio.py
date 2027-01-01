#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""地道英语口语屋 · K/L 短元音 /ɪ/ 组合音定点修复（方案 A，同源同法）

仅新增 /ɪd/ 与 /ɪp/ 两条组合音 MP3 + 两条清单登记，不修改任何产品代码、
不改动课程 JSON、不删除/替换/修改原有 48 条清单与全部已有 MP3、不引付费 API。

与 tools/generate-al-letter-audio.py 完全同一音源/编码链路：
- Windows 自带 Microsoft Zira Desktop (en-US) 离线 SAPI，无付费 API、无网络调用。
- ffmpeg libmp3lame (imageio-ffmpeg 附带，仅开发期工具) 64k/22050Hz/mono。
- 沿用 /æ/ 与 10 个已验收音素的「从真实单词裁出音段 + 淡入淡出」方法。

音源选择（从音源上杜绝字母名称 /aɪ/）：
- /ɪd/ 取自真实单词 'kid' 的 /ɪ/+/d/ 段（裁掉首辅音 /k/），帧 21-55。
- /ɪp/ 取自真实单词 'lip' 的 /ɪ/+/p/ 段（裁掉首辅音 /l/），帧 20-61。
两个载体词中的 i 都是美式短元音 /ɪ/，绝非字母名称 I /aɪ/；
尾辅音是真实 /d/、/p/，不额外添加 /ə/ 等元音，也不是 IPA 符号朗读。

产物（全部为新增文件）：
  public/assets/audio/phonics/blends/id.mp3
  public/assets/audio/phonics/blends/ip.mp3
  public/assets/audio-manifest.json  追加 phonics.blend.p11.id / phonics.blend.p12.ip
  verify/diag/kl_blend_audio_report.json  客观声学参数与人工试听状态记录

人工试听：本脚本不做、也不宣称人工听音确认。每条音频 humanListening 恒为
"pending-iphone-wechat"，由用户在 iPhone 微信真机听音确认后回填。
"""
import copy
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
BLEND_DIR = os.path.join(AUDIO, "phonics", "blends")
MANIFEST = os.path.join(ROOT, "public", "assets", "audio-manifest.json")
WORKSPACE = r"C:/Users/Administrator/WorkBuddy/spaces/2026_12_19_19-25-20"
REPORT = os.path.join(WORKSPACE, "verify", "diag", "kl_blend_audio_report.json")
SAMPLE_RATE = 22050
VOICE_NAME = "Microsoft Zira Desktop"
FRAME = int(SAMPLE_RATE * 0.01)  # 10ms

# key, ipa, carrier, frames, letter, label
BLENDS = [
    ("phonics.blend.p11.id", "/ɪd/", "kid", (21, 55), "id",
     "拼读 id（短元音 /ɪ/ + /d/）"),
    ("phonics.blend.p12.ip", "/ɪp/", "lip", (20, 61), "ip",
     "拼读 ip（短元音 /ɪ/ + /p/）"),
]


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


def fade(samples, fade_ms=18):
    out = list(samples)
    n = min(len(out) // 2, int(SAMPLE_RATE * fade_ms / 1000))
    for i in range(n):
        k = i / max(1, n)
        out[i] = int(out[i] * k)
        out[-1 - i] = int(out[-1 - i] * k)
    return out


def normalize(samples, target_peak):
    peak = max((abs(x) for x in samples), default=0)
    if peak == 0:
        return samples
    k = min(3.0, target_peak / peak)
    return [int(x * k) for x in samples]


def cut_blend(samples, frames):
    """裁出真实单词中的「短元音 + 尾辅音」连续段；不跨入首辅音，不补静音。"""
    a, b = frames
    seg = samples[a * FRAME:b * FRAME]
    return fade(normalize(seg, 5200), fade_ms=18)


def encode_mp3(wav_path, mp3_path):
    subprocess.run([
        imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
        "-i", wav_path, "-codec:a", "libmp3lame", "-b:a", "64k",
        "-ar", str(SAMPLE_RATE), "-ac", "1", mp3_path,
    ], check=True)


def main():
    os.makedirs(BLEND_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    manifest = json.load(open(MANIFEST, encoding="utf-8"))
    original = copy.deepcopy(manifest["entries"])
    assert len(original) == 48, "原有 48 条清单必须原样保留"
    assert "phonics.blend.p11.id" not in original and "phonics.blend.p12.ip" not in original

    rows = []
    with tempfile.TemporaryDirectory(prefix="kl-blend-") as tmp:
        for key, ipa, carrier, frames, letters, label in BLENDS:
            wav = os.path.join(tmp, "carrier-" + carrier + ".wav")
            synth(carrier, wav)
            # 与 analyze_blend_waves.py 一致：直接对原始 wav 按绝对 10ms 帧裁切，不做 trim_silence。
            samples = read_wav(wav)
            seg = cut_blend(samples, frames)
            out_wav = os.path.join(tmp, letters + ".wav")
            write_wav(out_wav, seg)
            rel = "phonics/blends/" + letters + ".mp3"
            encode_mp3(out_wav, os.path.join(AUDIO, rel))
            dur = round(len(seg) / SAMPLE_RATE, 3)
            source = (f"Windows SAPI Zira 离线合成真实单词 '{carrier}' 后裁出 {ipa} 组合音段"
                      f"（短元音 /ɪ/ + 尾辅音，裁掉首辅音；非 TTS 读 IPA、非字母名称 I /aɪ/、"
                      f"非例词整词、不额外添加 /ə/ 等元音）")
            manifest["entries"][key] = {
                "file": rel, "label": label, "ipa": ipa,
                "kind": "blend", "durationSec": dur,
                "source": source, "humanListening": "pending-iphone-wechat",
            }
            rows.append({
                "key": key, "ipa": ipa, "letters": letters,
                "file": "/assets/audio/" + rel, "durationSec": dur,
                "peak": max(abs(x) for x in seg), "meanRms": round(rms(seg), 1),
                "meanZcr": round(zcr(seg), 3), "kind": "blend",
                "carrier": carrier, "frameRange": list(frames),
                "source": f"离线 SAPI Zira 合成 '{carrier}' 裁切 + ffmpeg libmp3lame 64k/22050Hz/mono",
                "humanListening": "pending-iphone-wechat",
            })

    # 严格校验：原 48 条逐条内容完全不变，仅新增 2 条。
    for k, v in original.items():
        assert manifest["entries"][k] == v, "原有清单条目被修改: " + k
    assert set(manifest["entries"]) - set(original) == {
        "phonics.blend.p11.id", "phonics.blend.p12.ip"}, "新增条目超出本批范围"
    # 只新增一个 source 说明键，不改写任何既有说明。
    manifest["source"]["klBlendNote"] = (
        "K/L 组合音修复：/ɪd/ 与 /ɪp/ 沿用 /æ/ 与已验收音素的同源同法，"
        "从离线 SAPI Zira 合成真实单词 'kid'、'lip' 中裁出短元音 /ɪ/ + 尾辅音的连续段，"
        "音源本身不含字母名称 /aɪ/；两条 humanListening 均为 pending-iphone-wechat，"
        "尚未经 iPhone 微信真机人工听音确认，不得标记为通过。"
    )
    with open(MANIFEST, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write("\n")
    with open(REPORT, "w", encoding="utf-8", newline="\n") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("generated", len(rows), "blend MP3; manifest entries", len(manifest["entries"]))
    for r in rows:
        print(f"  {r['key']:28s} {r['ipa']:6s} {r['durationSec']:5.3f}s "
              f"peak={r['peak']:5d} rms={r['meanRms']:7.1f} zcr={r['meanZcr']}")


if __name__ == "__main__":
    main()
