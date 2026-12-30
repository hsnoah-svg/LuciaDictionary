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

// 播放可观测性：细粒度事件，用于把「JS 调用 play()」「play() Promise 成功」
// 「浏览器触发 onplaying」「音频结束/失败」分开记录。
// 重要：audioStatus = PLAYING 只代表已请求播放，既不等同于 onplaying 触发，
// 也不等同于 Android 手机扬声器真正出声。
export const AUDIO_EVENT = {
  CREATED: "created",
  PLAY_CALLED: "play-called",
  PLAY_PROMISE_RESOLVED: "play-promise-resolved",
  PLAY_PROMISE_REJECTED: "play-promise-rejected",
  RESOURCE_LOADED: "resource-loaded",
  PLAYING: "playing",
  ENDED: "ended",
  ERROR: "error",
  TTS_FALLBACK: "tts-fallback",
};

// 区分资源加载失败、播放被拒绝、解码失败、格式不支持、播放超时。
export const AUDIO_ERROR_KIND = {
  UNAVAILABLE: "unavailable",
  LOAD_FAILED: "load-failed",
  PLAY_REJECTED: "play-rejected",
  DECODE_FAILED: "decode-failed",
  UNSUPPORTED_FORMAT: "unsupported-format",
  PLAY_TIMEOUT: "play-timeout",
};

export function classifyAudioError(error, mediaErrorCode) {
  const code = Number(mediaErrorCode);
  if (code === 3) return AUDIO_ERROR_KIND.DECODE_FAILED; // MEDIA_ERR_DECODE
  if (code === 4) return AUDIO_ERROR_KIND.UNSUPPORTED_FORMAT; // MEDIA_ERR_SRC_NOT_SUPPORTED
  if (code === 2) return AUDIO_ERROR_KIND.LOAD_FAILED; // MEDIA_ERR_NETWORK
  const name = String(error?.name || "");
  if (name === "NotSupportedError") return AUDIO_ERROR_KIND.UNSUPPORTED_FORMAT;
  if (name === "NotAllowedError" || name === "AbortError") {
    return AUDIO_ERROR_KIND.PLAY_REJECTED;
  }
  return AUDIO_ERROR_KIND.LOAD_FAILED;
}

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
  "/h/": { word: "hat", aria: "字母音 /h/，听 hat 里的 h" },
  "/ɪ/": { word: "pig", aria: "短元音 /ɪ/，听 pig 里的 i" },
  "/dʒ/": { word: "jump", aria: "字母音 /dʒ/，听 jump 里的 j" },
  "/l/": { word: "leg", aria: "字母音 /l/，听 leg 里的 l" },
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

// 多字母课（p04-p06）一课覆盖三个字母：每个字母的名称各有一个朗读目标，
// 与 p01-p03 的「一课一个字母名称」保持同一套路由规则（TTS 兜底，不新建 MP3）。
const LETTER_NAME_GROUPS = {
  p04: [
    { key: "phonics.p04.letterName.d", ttsText: "D", ariaLabel: "字母名称 D，读作 /diː/" },
    { key: "phonics.p04.letterName.e", ttsText: "E", ariaLabel: "字母名称 E，读作 /iː/" },
    { key: "phonics.p04.letterName.f", ttsText: "F", ariaLabel: "字母名称 F，读作 /ɛf/" },
  ],
  p05: [
    { key: "phonics.p05.letterName.g", ttsText: "G", ariaLabel: "字母名称 G，读作 /dʒiː/" },
    { key: "phonics.p05.letterName.h", ttsText: "H", ariaLabel: "字母名称 H，读作 /eɪtʃ/" },
    { key: "phonics.p05.letterName.i", ttsText: "I", ariaLabel: "字母名称 I，读作 /aɪ/" },
  ],
  p06: [
    { key: "phonics.p06.letterName.j", ttsText: "J", ariaLabel: "字母名称 J，读作 /dʒeɪ/" },
    { key: "phonics.p06.letterName.k", ttsText: "K", ariaLabel: "字母名称 K，读作 /keɪ/" },
    { key: "phonics.p06.letterName.l", ttsText: "L", ariaLabel: "字母名称 L，读作 /ɛl/" },
  ],
};

// 多字母课的字母音：只列本课明确教学的字母音（IPA 指向真实单词提示，不读 IPA 字符）。
const LETTER_SOUND_GROUPS = {
  p04: [
    { letter: "D", ipa: "/d/" },
    { letter: "E", ipa: "/ɛ/" },
    { letter: "F", ipa: "/f/" },
  ],
  p05: [
    { letter: "G", ipa: "/ɡ/" },
    { letter: "H", ipa: "/h/" },
    { letter: "I", ipa: "/ɪ/" },
  ],
  p06: [
    { letter: "J", ipa: "/dʒ/" },
    { letter: "K", ipa: "/k/" },
    { letter: "L", ipa: "/l/" },
  ],
};

// 组合音（非单音素）的音频映射与 TTS 兜底文本，来自 v0.4 拼读步骤。
const BLEND_IPA_TARGETS = {
  "/æt/": { key: "phonics.p01.at", ttsText: "at", ariaLabel: "拼读 /æt/，读作 at" },
  "/kæt/": { key: "phonics.p01.cat", ttsText: "cat", ariaLabel: "拼读 /kæt/，读作 cat" },
  "/ɛd/": { key: "phonics.p02.ed", ttsText: "ed", ariaLabel: "拼读 /ɛd/，读作 ed" },
  "/bɛd/": { key: "phonics.p02.bed", ttsText: "bed", ariaLabel: "拼读 /bɛd/，读作 bed" },
  // p04-p06：先读部分拼读块，再读完整 CVC 词（TTS 兜底，不新增 MP3）。
  "/æd/": { key: "phonics.p04.ad", ttsText: "ad", ariaLabel: "拼读 /æd/，读作 ad" },
  "/dæd/": { key: "phonics.p04.dad", ttsText: "dad", ariaLabel: "拼读 /dæd/，读作 dad" },
  "/hæt/": { key: "phonics.p05.hat", ttsText: "hat", ariaLabel: "拼读 /hæt/，读作 hat" },
  "/æm/": { key: "phonics.p06.am", ttsText: "am", ariaLabel: "拼读 /æm/，读作 am" },
  "/dʒæm/": { key: "phonics.p06.jam", ttsText: "jam", ariaLabel: "拼读 /dʒæm/，读作 jam" },
};

let manifest = null;
let activeAudio = null;
let activeToken = 0;
let audioStatus = AUDIO_STATUS.IDLE;

// 最近一次播放的四状态报告 + 事件流水，供真机取证（不做自动结论）。
const AUDIO_DIAGNOSTICS_LIMIT = 60;
const audioDiagnostics = [];
let playbackReport = null;

export function getAudioDiagnostics() {
  return audioDiagnostics.map((item) => ({ ...item }));
}

export function clearAudioDiagnostics() {
  audioDiagnostics.length = 0;
}

export function getAudioPlaybackReport() {
  return playbackReport ? { ...playbackReport } : null;
}

function emitAudioEvent(options, event, detail = {}) {
  const entry = { at: Date.now(), event, ...detail };
  audioDiagnostics.push(entry);
  if (audioDiagnostics.length > AUDIO_DIAGNOSTICS_LIMIT) audioDiagnostics.shift();
  options.onPlayEvent?.(entry);
  return entry;
}

function updateReport(patch) {
  if (!playbackReport) return;
  Object.assign(playbackReport, patch, { updatedAt: Date.now() });
}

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

// 统一的一课多字母名称目标：p01-p03 仍返回单个旧目标；p04-p06 返回本课三个字母。
export function letterNameTargets(lessonId) {
  const single = LETTER_NAME_TARGETS[lessonId];
  if (single) return [single];
  const group = LETTER_NAME_GROUPS[lessonId];
  return group ? group.map((t) => ({ ...t, kind: "letterName", lessonId })) : [];
}

// 多字母课的字母音目标：走 phonicsTargetFromIpa 的真实单词提示，不把 IPA 字符交给 TTS。
export function letterSoundTargets(lessonId) {
  const group = LETTER_SOUND_GROUPS[lessonId];
  if (!group) return [];
  return group
    .map(({ letter, ipa }) => {
      const target = phonicsTargetFromIpa(ipa, lessonId);
      return target ? { ...target, letter } : null;
    })
    .filter(Boolean);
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

// 固定口语对话行的稳定音频 key：conversation.t01.01 ... conversation.t05.10
// 与 tools/generate-conversation-audio.py 的 manifest 登记规则严格一致。
// lineIndex 为 1-based，与教学数据 dialogue 顺序一一对应。
export function conversationLineTarget(topicId, lineIndex, text) {
  const tid = String(topicId || "").trim();
  const n = Number(lineIndex);
  if (!tid || !Number.isInteger(n) || n < 1) return null;
  return {
    key: `conversation.${tid}.${String(n).padStart(2, "0")}`,
    ttsText: String(text || ""),
    ariaLabel: `朗读第 ${n} 句`,
    kind: "conversationLine",
    topicId: tid,
    lineIndex: n,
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
    current.onplaying = null;
    current.onloadeddata = null;
  }
  audioStatus = AUDIO_STATUS.STOPPED;
}

export function playLearningAudio(entry, options = {}) {
  const {
    onEnd,
    onError,
    onPlayEvent,
    AudioImpl = globalThis.Audio,
    timeoutMs = AUDIO_TIMEOUT_MS,
  } = options;
  const url = audioUrl(entry);
  if (!url || typeof AudioImpl !== "function") {
    audioStatus = AUDIO_STATUS.LOAD_FAILED;
    emitAudioEvent(options, AUDIO_EVENT.ERROR, {
      url,
      errorKind: AUDIO_ERROR_KIND.UNAVAILABLE,
      message: "audio unavailable",
    });
    onError?.(new Error("audio unavailable"));
    return false;
  }
  stopLearningAudio();
  const token = activeToken;
  let finished = false;
  let timer = null;
  playbackReport = {
    url,
    key: entry?.key || "",
    stage: "created",
    resourceState: "pending",
    playCalled: false,
    playPromise: "pending",
    playingEventFired: false,
    ended: false,
    errorKind: null,
    errorMessage: "",
    mediaErrorCode: null,
    startedAt: Date.now(),
    updatedAt: Date.now(),
  };
  emitAudioEvent(options, AUDIO_EVENT.CREATED, { url, key: playbackReport.key });
  const audio = new AudioImpl(url);
  audio.preload = "auto";
  activeAudio = audio;
  // 仅表示"已请求播放"；是否被浏览器真正播放由 onplaying 事件单独证明。
  audioStatus = AUDIO_STATUS.PLAYING;

  const done = (ok, error, errorKind) => {
    if (finished || token !== activeToken) return;
    finished = true;
    if (timer) clearTimeout(timer);
    if (activeAudio === audio) activeAudio = null;
    if (ok) {
      audioStatus = AUDIO_STATUS.ENDED;
      updateReport({ stage: "ended", ended: true });
      emitAudioEvent(options, AUDIO_EVENT.ENDED, { url });
      onEnd?.();
      return;
    }
    audioStatus = AUDIO_STATUS.LOAD_FAILED;
    const mediaCode = audio.error?.code ?? null;
    const kind = errorKind || classifyAudioError(error, mediaCode);
    const message = String(error?.message || error || "audio load failed");
    updateReport({
      stage: "failed",
      errorKind: kind,
      errorMessage: message,
      mediaErrorCode: mediaCode,
    });
    emitAudioEvent(options, AUDIO_EVENT.ERROR, {
      url,
      errorKind: kind,
      message,
      mediaErrorCode: mediaCode,
    });
    onError?.(error || new Error("audio load failed"));
  };

  audio.onloadeddata = () => {
    if (token !== activeToken) return;
    updateReport({ resourceState: "loaded" });
    emitAudioEvent(options, AUDIO_EVENT.RESOURCE_LOADED, { url });
  };
  audio.onplaying = () => {
    if (token !== activeToken) return;
    // 浏览器实际开始播放的唯一前端事件证据；仍不能等同于手机扬声器出声。
    updateReport({ stage: "playing", playingEventFired: true });
    emitAudioEvent(options, AUDIO_EVENT.PLAYING, { url });
  };
  audio.onended = () => done(true);
  audio.onerror = () => done(false, new Error("audio error"));
  timer = setTimeout(
    () => done(false, new Error("audio timeout"), AUDIO_ERROR_KIND.PLAY_TIMEOUT),
    timeoutMs,
  );

  try {
    updateReport({ stage: "play-called", playCalled: true });
    emitAudioEvent(options, AUDIO_EVENT.PLAY_CALLED, { url });
    const result = audio.play();
    if (result && typeof result.then === "function") {
      result.then(
        () => {
          if (finished || token !== activeToken) return;
          updateReport({ playPromise: "resolved" });
          emitAudioEvent(options, AUDIO_EVENT.PLAY_PROMISE_RESOLVED, { url });
        },
        (error) => {
          if (finished || token !== activeToken) return;
          updateReport({ playPromise: "rejected" });
          emitAudioEvent(options, AUDIO_EVENT.PLAY_PROMISE_REJECTED, {
            url,
            errorKind: AUDIO_ERROR_KIND.PLAY_REJECTED,
            message: String(error?.message || error || "play rejected"),
          });
          done(false, error, AUDIO_ERROR_KIND.PLAY_REJECTED);
        },
      );
    } else {
      updateReport({ playPromise: "none" });
    }
    return true;
  } catch (error) {
    done(false, error, AUDIO_ERROR_KIND.PLAY_REJECTED);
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
    onPlayEvent,
    AudioImpl,
  } = options;
  if (!target) return false;
  const entry = getAudioEntry(target.key, source);
  if (entry) {
    const started = playLearningAudio({ ...entry, key: target.key }, {
      AudioImpl,
      onPlayEvent,
      onEnd,
      onError: (error) => {
        onStatus?.(AUDIO_STATUS.TTS_FALLBACK);
        emitAudioEvent(options, AUDIO_EVENT.TTS_FALLBACK, { key: target.key });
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
