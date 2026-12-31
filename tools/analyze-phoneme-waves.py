#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读声学分析：用离线 SAPI Zira 合成载体词，输出 10ms 帧的 RMS/ZCR，
用于客观确定「纯音素段」的裁切边界（不写任何 MP3、不改清单）。
与已验收 /æ/ 的 extract_short_ae 同一音源、同一采样率。
"""
import math
import os
import struct
import tempfile
import wave

import win32com.client

SAMPLE_RATE = 22050
VOICE_NAME = "Microsoft Zira Desktop"
CARRIERS = {
    "/b/": "bed", "/k/": "cat", "/d/": "dad", "/ɛ/": "egg",
    "/f/": "fish", "/ɡ/": "gum", "/h/": "hat", "/ɪ/": "igloo",
    "/dʒ/": "jam", "/l/": "leg",
}


def synth(text, path):
    voice = win32com.client.Dispatch("SAPI.SpVoice")
    for item in voice.GetVoices():
        if VOICE_NAME in item.GetDescription():
            voice.Voice = item
            break
    voice.Rate = -1
    voice.Volume = 100
    stream = win32com.client.Dispatch("SAPI.SpFileStream")
    stream.Open(path, 3, False)
    voice.AudioOutputStream = stream
    voice.Speak(text, 0)
    stream.Close()


def read_wav(path):
    with wave.open(path, "rb") as w:
        raw = w.readframes(w.getnframes())
    return list(struct.unpack("<" + "h" * (len(raw) // 2), raw))


def rms(s):
    return math.sqrt(sum(x * x for x in s) / max(1, len(s)))


def zcr(s):
    if len(s) < 2:
        return 0
    return sum(1 for i in range(1, len(s)) if (s[i - 1] < 0) != (s[i] < 0)) / len(s)


def trim(samples, threshold=120):
    peak = max((abs(x) for x in samples), default=0)
    if peak == 0:
        return samples
    thr = max(threshold, peak * 0.02)
    active = [i for i, x in enumerate(samples) if abs(x) > thr]
    if not active:
        return samples
    return samples[max(0, active[0] - int(SAMPLE_RATE * 0.015)): min(len(samples), active[-1] + int(SAMPLE_RATE * 0.025))]


def main():
    with tempfile.TemporaryDirectory(prefix="phoneme-analyze-") as tmp:
        for ipa, word in CARRIERS.items():
            path = os.path.join(tmp, word + ".wav")
            synth(word, path)
            s = trim(read_wav(path))
            frame = int(SAMPLE_RATE * 0.01)
            print(f"\n=== {ipa} carrier '{word}' len={len(s)/SAMPLE_RATE:.3f}s ===")
            line = []
            for i in range(0, len(s), frame):
                f = s[i:i + frame]
                line.append(f"{int(rms(f)):5d}/{zcr(f):.2f}")
            print(" ".join(f"{j:02d}:{v}" for j, v in enumerate(line)))


if __name__ == "__main__":
    main()
