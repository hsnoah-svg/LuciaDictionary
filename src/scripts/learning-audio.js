// ---------------------------------------------------------------------------
// 地道英语口语屋 · 核心固定教学内容音频路由（方案 C）
// 固定内容优先使用本地 MP3 + HTML5 Audio；动态生成内容保留浏览器 TTS。
// 严禁把 IPA 音标字符（如 æ、b、k）直接交给 TTS，也严禁用字母名称冒充字母音。
// ---------------------------------------------------------------------------

export const AUDIO_MANIFEST_URL = "/assets/audio-manifest.json";
export const AUDIO_TIMEOUT_MS = 8000;

export const AUDIO_STATUS = {
  IDLE: "idle",
  PLAYING: "playing",
  ENDED: "ended",
  LOAD_FAILED: "load-failed",
  STOPPED: "stopped",
  TTS_FALLBACK: "tts-fallback",
};

// 字母音的 TTS 兜底提示词：只使用含该音素的真实单词，绝不使用 IPA 字符或字母名称。
// 例：/æ/ 用 cat 提示，不用 "A"（/eɪ/）也不用 "æ"。
const PHONEME_CUE_WORDS = {
  "/æ/": { word: "cat", aria: "短元音 /æ/，听 cat 里的 a" },
  "/b/": { word: "ball", aria: "字母音 /b/，听 ball 里的 b" },
  "/k/": { word: "cat", aria: "字母音 /k/，听 cat 里的 c" },
  "/s/": { word: "sun", aria: "字母音 /s/，听 sun 里的 s" },
  "/t/": { word: "top", aria: "字母音 /t/，听 top 里的 t" },
  "/p/": { word: "pen", aria: "字母音 /p/，听 pen 里的 p" },
  "/ɛ/": { word: "pen", aria: "短元音 /ɛ/，听 pen 里的 e" },
  "/ʌ/": { word: "sun", aria: "短元音 /ʌ/，听 sun 里的 u" },
  "/ɑ/": { word: "car", aria: "元音 /ɑ/，听 car 里的 a" },
  "/d/": { word: "dog", aria: "字母音 /d/，听 dog 里的 d" },
  "/m/": { word: "map", aria: "字母音 /m/，听 map 里的 m" },
  "/n/": { word: "net", aria: "字母音 /n/，听 net 里的 n" },
  "/r/": { word: "red", aria: "字母音 /r/，听 red 里的 r" },
  "/f/": { word: "fish", aria: "字母音 /f/，听 fish 里的 f" },
  "/ɡ/": { word: "bag", aria: "字母音 /ɡ/，听 bag 里的 g" },
};

// 字母名称（不是字母音）只在"字母名称"教学环节使用。
const LETTER_NAME_TARGETS = {
  p01: { key: "phonics.p01.letterName", ttsText: "A", ariaLabel: "字母名称 A，读作 /eɪ/" },
  p02: { key: "phonics.p02.letterName", ttsText: "B", ariaLabel: "字母名称 B，读作 /biː/" },
  p03: { key: "phonics.p03.letterName", ttsText: "C", ariaLabel: "字母名称 C，读作 /siː/" },
};

const LETTER_SOUND_KEYS = {
  p01: "phonics.p01.letterSound",
  p02: "phonics.p02.letterSound",
  p03: "phonics.p03.letterSound",
};

// 组合音（非单音素）的音频映射与 TTS 兜底文本，来自 v0.4 拼读步骤。
const BLEND_IPA_TARGETS = {
  "/æt/": { key: "phonics.p01.at", ttsText: "at", ariaLabel: "拼读 /æt/，读作 at" },
  "/kæt/": { key: "phonics.p01.cat", ttsText: "cat", ariaLabel: "拼读 /kæt/，读作 cat" },
  "/ɛd/": { key: "phonics.p02.ed", ttsText: "ed", ariaLabel: "拼读 /ɛd/，读作 ed" },
  "/bɛd/": { key: "phonics.p02.bed", ttsText: "bed", ariaLabel: "拼读 /bɛd/，读作 bed" },
};

let manifest = null;
let activeAudio = null;
let activeToken = 0;
let audioStatus = AUDIO_STATUS.IDLE;

export function getAudioManifest() {
  return manifest;
}

export function setAudioManifest(next) {
  manifest = next && typeof next === "object" ? next : null;
}

export async function loadAudioManifest(fetchImpl = globalThis.fetch) {
  try {
    const res = await fetchImpl(AUDIO_MANIFEST_URL);
    if (!res?.ok) return null;
    const data = await res.json();
    manifest = data && typeof data === "object" ? data : null;
    return manifest;
  } catch {
    return null;
  }
}

export function getAudioStatus() {
  return audioStatus;
}

export function getAudioEntry(key, source = manifest) {
  if (!key || !source?.entries) return null;
  return source.entries[key] || null;
}

export function audioUrl(entry, source = manifest) {
  if (!entry?.file) return "";
  const base = source?.basePath || "/assets/audio/";
  return base.replace(/\/$/, "") + "/" + entry.file.replace(/^\//, "");
}

export function isIpaOnly(text) {
  const cleaned = String(text || "").trim();
  return Boolean(cleaned) && !/[A-Za-z0-9]/.test(cleaned);
}

export function cueForIpa(ipa) {
  const key = String(ipa || "").trim();
  return PHONEME_CUE_WORDS[key] || null;
}

export function letterNameTarget(lessonId) {
  return LETTER_NAME_TARGETS[lessonId] || null;
}

export function phonicsTargetFromIpa(ipa, lessonId = "") {
  const key = String(ipa || "").trim();
  const blend = BLEND_IPA_TARGETS[key];
  if (blend) {
    return { ...blend, ipa: key, kind: "blend", lessonId };
  }
  const cue = cueForIpa(key);
  if (!cue) return null;
  const norm = key.replace(/^\/|\/$/g, "");
  return {
    key: LETTER_SOUND_KEYS[lessonId] || `phonics.ipa.${norm}`,
    ipa: key,
    kind: "letterSound",
    lessonId,
    ttsText: cue.word,
    ariaLabel: cue.aria,
  };
}

export function phonicsWordTarget(word, lessonId = "", keySuffix = "") {
  const w = String(word || "").trim();
  if (!w) return null;
  const key = keySuffix
    ? `phonics.${lessonId}.${keySuffix}`
    : `phonics.${lessonId}.${w.toLowerCase()}`;
  return {
    key,
    ipa: "",
    kind: "word",
    lessonId,
    ttsText: w,
    ariaLabel: `朗读 ${w}`,
  };
}

export function phonicsStepTarget(step, lessonId = "") {
  if (!step) return null;
  const letters = String(step.letters || "").trim();
  const sound = String(step.sound || "").trim();
  const ipaCue = cueForIpa(sound);
  if (letters.length === 1 && ipaCue) {
    return {
      key: LETTER_SOUND_KEYS[lessonId] || `phonics.ipa.${sound.replace(/^\/|\/$/g, "")}`,
      ipa: sound,
      kind: "letterSound",
      lessonId,
      // 关键修复：绝不把 IPA 去斜杠后的字符（æ/b/k）交给 TTS。
      ttsText: ipaCue.word,
      ariaLabel: ipaCue.aria,
    };
  }
  if (letters) {
    const blend = BLEND_IPA_TARGETS[sound];
    return {
      key: blend?.key || `phonics.${lessonId}.${letters.toLowerCase()}`,
      ipa: sound,
      kind: "blend",
      lessonId,
      ttsText: letters,
      ariaLabel: `朗读 ${letters}${sound ? `，${sound}` : ""}`,
    };
  }
  return phonicsTargetFromIpa(sound, lessonId);
}

// 从跟读提示中按出现顺序提取发音目标：/æ/ → /æt/ → cat
export function readalongTargetsFromPrompt(prompt, lessonId = "") {
  const text = String(prompt || "");
  const tokens = [];
  const re = /\/([^/]+)\/|([A-Za-z][A-Za-z' -]*)/g;
  let match;
  while ((match = re.exec(text))) {
    const ipa = match[1] ? `/${match[1].trim()}/` : "";
    const word = match[2] ? match[2].trim() : "";
    if (ipa) {
      const target = phonicsTargetFromIpa(ipa, lessonId);
      if (target) tokens.push(target);
      // 未知 IPA 不用字母名冒充，也不朗读课程编号，直接跳过。
    } else if (word && /^[A-Za-z][A-Za-z' -]*$/.test(word)) {
      const lower = word.toLowerCase();
      // 去掉提示语中的常见连接词，避免把 "跟着读" 之类误拼进英文。
      if (["the", "and", "to", "of", "as", "in"].includes(lower)) continue;
      tokens.push(phonicsWordTarget(word, lessonId));
    }
  }
  return tokens;
}

export function stopLearningAudio() {
  activeToken++;
  const current = activeAudio;
  activeAudio = null;
  if (current) {
    try {
      current.pause();
      current.currentTime = 0;
    } catch {}
    current.onended = null;
    current.onerror = null;
  }
  audioStatus = AUDIO_STATUS.STOPPED;
}

export function playLearningAudio(entry, options = {}) {
  const { onEnd, onError, AudioImpl = globalThis.Audio, timeoutMs = AUDIO_TIMEOUT_MS } = options;
  const url = audioUrl(entry);
  if (!url || typeof AudioImpl !== "function") {
    audioStatus = AUDIO_STATUS.LOAD_FAILED;
    onError?.(new Error("audio unavailable"));
    return false;
  }
  stopLearningAudio();
  const token = activeToken;
  let finished = false;
  let timer = null;
  const audio = new AudioImpl(url);
  audio.preload = "auto";
  activeAudio = audio;
  audioStatus = AUDIO_STATUS.PLAYING;

  const done = (ok, error) => {
    if (finished || token !== activeToken) return;
    finished = true;
    if (timer) clearTimeout(timer);
    if (activeAudio === audio) activeAudio = null;
    if (ok) {
      audioStatus = AUDIO_STATUS.ENDED;
      onEnd?.();
    } else {
      audioStatus = AUDIO_STATUS.LOAD_FAILED;
      onError?.(error || new Error("audio load failed"));
    }
  };

  audio.onended = () => done(true);
  audio.onerror = () => done(false, new Error("audio error"));
  timer = setTimeout(() => done(false, new Error("audio timeout")), timeoutMs);

  try {
    const result = audio.play();
    if (result && typeof result.catch === "function") {
      result.catch((error) => done(false, error));
    }
    return true;
  } catch (error) {
    done(false, error);
    return false;
  }
}

// 统一播放入口：优先 MP3，缺失或失败时降级到安全的 TTS 文本。
export function playLearningTarget(target, options = {}) {
  const {
    manifest: source = manifest,
    speak,
    onEnd,
    onError,
    onStatus,
    AudioImpl,
  } = options;
  if (!target) return false;
  const entry = getAudioEntry(target.key, source);
  if (entry) {
    const started = playLearningAudio(entry, {
      AudioImpl,
      onEnd,
      onError: (error) => {
        onStatus?.(AUDIO_STATUS.TTS_FALLBACK);
        const spoken = typeof speak === "function" ? speak(target.ttsText, onEnd) : false;
        if (!spoken) onError?.(error);
      },
    });
    if (started) {
      onStatus?.(AUDIO_STATUS.PLAYING);
      return true;
    }
  }
  onStatus?.(AUDIO_STATUS.TTS_FALLBACK);
  return typeof speak === "function" ? speak(target.ttsText, onEnd) : false;
}

export function playLearningTargets(targets, options = {}) {
  const list = (Array.isArray(targets) ? targets : [targets]).filter(Boolean);
  if (!list.length) return false;
  let index = 0;
  const next = () => {
    if (index >= list.length) {
      options.onEnd?.();
      return;
    }
    const target = list[index++];
    playLearningTarget(target, { ...options, onEnd: next });
  };
  next();
  return true;
}
