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
  // 纯辅音/元音音素没有人工听音确认的独立录音：明确不播放，不伪装成成功。
  PHONEME_PENDING: "phoneme-pending",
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
  PHONEME_PENDING: "phoneme-pending",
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

// ---------------------------------------------------------------------------
// A–L 十二个独立字母课：四类音频目标严格分离
//   letterName  : 只朗读单个字母名称（A /eɪ/、B /biː/ …），不加 "capital"、不加例词
//   letterSound : 只播放「独立音素录音」；无经人工听音确认的录音时标记 pending 且不播放，
//                 绝不退化成 exampleWord 或 letterName，也不把 IPA 字符串交给 TTS
//   word        : 例词整词发音（apple、dog、jam …）
//   blend       : 拼读块 / 完整拼读词（at、ad、dad …）
// 现有 27 个已验收 MP3 的键与映射逐项保留（见 audio-manifest.json）。
// ---------------------------------------------------------------------------

export const AUDIO_KIND = {
  LETTER_NAME: "letterName",
  LETTER_SOUND: "letterSound",
  WORD: "word",
  BLEND: "blend",
};

// 一字母一课，顺序恒为 A→L。
export const LETTER_COURSES = [
  { id: "p01", letter: "A", nameIpa: "/eɪ/", soundIpa: "/æ/" },
  { id: "p02", letter: "B", nameIpa: "/biː/", soundIpa: "/b/" },
  { id: "p03", letter: "C", nameIpa: "/siː/", soundIpa: "/k/" },
  { id: "p04", letter: "D", nameIpa: "/diː/", soundIpa: "/d/" },
  { id: "p05", letter: "E", nameIpa: "/iː/", soundIpa: "/ɛ/" },
  { id: "p06", letter: "F", nameIpa: "/ɛf/", soundIpa: "/f/" },
  { id: "p07", letter: "G", nameIpa: "/dʒiː/", soundIpa: "/ɡ/" },
  { id: "p08", letter: "H", nameIpa: "/eɪtʃ/", soundIpa: "/h/" },
  { id: "p09", letter: "I", nameIpa: "/aɪ/", soundIpa: "/ɪ/" },
  { id: "p10", letter: "J", nameIpa: "/dʒeɪ/", soundIpa: "/dʒ/" },
  { id: "p11", letter: "K", nameIpa: "/keɪ/", soundIpa: "/k/" },
  { id: "p12", letter: "L", nameIpa: "/ɛl/", soundIpa: "/l/" },
];
export const LESSON_LETTERS = Object.fromEntries(
  LETTER_COURSES.map((c) => [c.id, c.letter]),
);
export const LETTER_NAME_IPA = Object.fromEntries(
  LETTER_COURSES.map((c) => [c.letter, c.nameIpa]),
);
export const LETTER_SOUND_IPA = Object.fromEntries(
  LETTER_COURSES.map((c) => [c.letter, c.soundIpa]),
);

// 独立音素录音的音频键。/æ/ 复用已验收 MP3 键；其余键目前清单中没有对应录音，
// 在人工听音确认并登记前一律 pending，不允许用 TTS 提示词或例词顶替。
const PHONEME_AUDIO_KEYS = {
  "/æ/": "phonics.p01.letterSound",
  "/b/": "phonics.phoneme.b",
  "/k/": "phonics.phoneme.k",
  "/d/": "phonics.phoneme.d",
  "/ɛ/": "phonics.phoneme.e-short",
  "/f/": "phonics.phoneme.f",
  "/ɡ/": "phonics.phoneme.g",
  "/h/": "phonics.phoneme.h",
  "/ɪ/": "phonics.phoneme.i-short",
  "/dʒ/": "phonics.phoneme.j-sound",
  "/l/": "phonics.phoneme.l",
  "/s/": "phonics.phoneme.s",
  "/t/": "phonics.phoneme.t",
  "/p/": "phonics.phoneme.p",
  "/m/": "phonics.phoneme.m",
  "/n/": "phonics.phoneme.n",
  "/r/": "phonics.phoneme.r",
  "/ʌ/": "phonics.phoneme.u-short",
  "/ɑ/": "phonics.phoneme.o-short",
};

// 仅供无障碍标签使用的音素说明（绝不再作为 TTS 朗读文本）。
const PHONEME_ARIA = {
  "/æ/": "短元音 /æ/",
  "/b/": "字母音 /b/",
  "/k/": "字母音 /k/",
  "/d/": "字母音 /d/",
  "/ɛ/": "短元音 /ɛ/",
  "/f/": "字母音 /f/",
  "/ɡ/": "字母音 /ɡ/",
  "/h/": "字母音 /h/",
  "/ɪ/": "短元音 /ɪ/",
  "/dʒ/": "字母音 /dʒ/",
  "/l/": "字母音 /l/",
  "/s/": "字母音 /s/",
  "/t/": "字母音 /t/",
  "/p/": "字母音 /p/",
  "/m/": "字母音 /m/",
  "/n/": "字母音 /n/",
  "/r/": "字母音 /r/",
  "/ʌ/": "短元音 /ʌ/",
  "/ɑ/": "元音 /ɑ/",
};

// 字母名称的「读音拼写」白名单：TTS 兜底文本只可能是字母名称本身，
// 绝不是孤立大写字母（iOS 微信 TTS 会把 "B" 读成 "capital B"），
// 也不是 ball/cat/dog 等例词或中文教学说明文字。
// A 沿用已验收 MP3；B–L 也已在清单登记独立 MP3，以下仅作最后兜底。
export const LETTER_NAME_SPOKEN = {
  A: "ay", B: "bee", C: "see", D: "dee", E: "ee", F: "ef",
  G: "gee", H: "aitch", I: "eye", J: "jay", K: "kay", L: "el",
};
export function isSafeLetterNameText(text) {
  return Object.values(LETTER_NAME_SPOKEN).includes(String(text || "").trim());
}

const LETTER_NAME_TARGETS = Object.fromEntries(
  LETTER_COURSES.map((c) => [
    c.id,
    {
      key: c.id === "p01" ? "phonics.p01.letterName" : `phonics.letterName.${c.letter.toLowerCase()}`,
      ipa: c.nameIpa,
      // 只朗读字母名称；不含 capital / uppercase / lowercase、不含例词、不含教学说明。
      ttsText: LETTER_NAME_SPOKEN[c.letter],
      ariaLabel: `字母名称 ${c.letter}，读作 ${c.nameIpa}`,
      kind: AUDIO_KIND.LETTER_NAME,
      lessonId: c.id,
      letter: c.letter,
    },
  ]),
);

// 组合音（非单音素）的音频映射与 TTS 兜底文本，来自 v0.4 拼读步骤。
// p01/p02 的既有键原样保留；其余按「课 + 拼读块」生成稳定键。
const BLEND_IPA_TARGETS = {
  "/æt/": { key: "phonics.p01.at", ttsText: "at", ariaLabel: "拼读 /æt/，读作 at" },
  "/kæt/": { key: "phonics.p01.cat", ttsText: "cat", ariaLabel: "拼读 /kæt/，读作 cat" },
  "/ɛd/": { key: "phonics.p02.ed", ttsText: "ed", ariaLabel: "拼读 /ɛd/，读作 ed" },
  "/bɛd/": { key: "phonics.p02.bed", ttsText: "bed", ariaLabel: "拼读 /bɛd/，读作 bed" },
  // A–L 各课步骤2的拼读块：按课程 JSON 的 letters 一一登记，键与 phonicsStepTarget 一致。
  "/æd/": { key: "phonics.blend.p04.ad", ttsText: "ad", ariaLabel: "拼读 /æd/，读作 ad" },
  "/ɛn/": { key: "phonics.blend.p05.en", ttsText: "en", ariaLabel: "拼读 /ɛn/，读作 en" },
  "/æn/": { key: "phonics.blend.p06.an", ttsText: "an", ariaLabel: "拼读 /æn/，读作 an" },
  "/ʌm/": { key: "phonics.blend.p07.um", ttsText: "um", ariaLabel: "拼读 /ʌm/，读作 um" },
  "/ɪɡ/": { key: "phonics.blend.p09.ig", ttsText: "ig", ariaLabel: "拼读 /ɪɡ/，读作 ig" },
  "/æm/": { key: "phonics.blend.p10.am", ttsText: "am", ariaLabel: "拼读 /æm/，读作 am" },
  "/ɪd/": { key: "phonics.blend.p11.id", ttsText: "id", ariaLabel: "拼读 /ɪd/，读作 id" },
  "/ɪp/": { key: "phonics.blend.p12.ip", ttsText: "ip", ariaLabel: "拼读 /ɪp/，读作 ip" },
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

// 纯音素是否存在「独立音素录音」：以清单中登记的 letterSound 条目为唯一依据。
// 未登记时返回 pending，调用方必须停止播放，不得用 TTS 或例词冒充。
export function phonemeAudioState(key, source = manifest) {
  const entry = getAudioEntry(key, source);
  return entry?.kind === AUDIO_KIND.LETTER_SOUND ? "confirmed" : "pending";
}

export function cueForIpa(ipa) {
  const key = String(ipa || "").trim();
  return PHONEME_AUDIO_KEYS[key]
    ? { aria: PHONEME_ARIA[key] || `字母音 ${key}` }
    : null;
}

export function letterNameTarget(lessonId) {
  return LETTER_NAME_TARGETS[lessonId] || null;
}

// 一字母一课：每课恰好一个「听字母名称」目标。
export function letterNameTargets(lessonId) {
  const target = LETTER_NAME_TARGETS[lessonId];
  return target ? [{ ...target }] : [];
}

// 一字母一课：每课恰好一个「听字母音」目标（只对应独立音素录音）。
export function letterSoundTarget(lessonId) {
  const course = LETTER_COURSES.find((c) => c.id === lessonId);
  if (!course) return null;
  return phonemeTarget(course.soundIpa, lessonId);
}

export function letterSoundTargets(lessonId) {
  const target = letterSoundTarget(lessonId);
  return target ? [target] : [];
}

// 音素目标：key 指向独立音素录音；ttsText 恒为空，保证任何兜底都不会朗读例词或字母名。
export function phonemeTarget(ipa, lessonId = "") {
  const key = String(ipa || "").trim();
  const audioKey = PHONEME_AUDIO_KEYS[key];
  if (!audioKey) return null;
  return {
    key: audioKey,
    ipa: key,
    kind: AUDIO_KIND.LETTER_SOUND,
    lessonId,
    letter: LESSON_LETTERS[lessonId] || "",
    ttsText: "",
    ariaLabel: `${PHONEME_ARIA[key] || `字母音 ${key}`}（独立音素录音）`,
  };
}

// IPA -> 目标：组合音走 blend（可朗读拼读块），纯音素走 letterSound（独立录音或 pending）。
export function phonicsTargetFromIpa(ipa, lessonId = "") {
  const key = String(ipa || "").trim();
  const blend = BLEND_IPA_TARGETS[key];
  if (blend) {
    return { ...blend, ipa: key, kind: AUDIO_KIND.BLEND, lessonId };
  }
  return phonemeTarget(key, lessonId);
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
    kind: AUDIO_KIND.WORD,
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

// 步骤5「拼读过程」：单字母步骤显示的音标是什么，喇叭就指向同一音素的独立录音；
// 绝不播放例词（dog/dad/ball…）、字母名称或 IPA 字符串。
export function phonicsStepTarget(step, lessonId = "") {
  if (!step) return null;
  const letters = String(step.letters || "").trim();
  const sound = String(step.sound || "").trim();
  const phoneme = phonemeTarget(sound, lessonId);
  if (letters.length === 1 && phoneme) {
    return phoneme;
  }
  if (letters) {
    const blend = BLEND_IPA_TARGETS[sound];
    return {
      key: blend?.key || `phonics.blend.${lessonId || "common"}.${letters.toLowerCase()}`,
      ipa: sound,
      kind: AUDIO_KIND.BLEND,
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
    onPending,
    AudioImpl,
  } = options;
  if (!target) return false;
  const entry = getAudioEntry(target.key, source);
  // 纯音素只认「独立音素录音」。清单没有登记 => 明确 pending，不播放、不 TTS、
  // 不朗读例词或字母名称；已登记但加载失败时同样不允许降级到 TTS 词。
  if (target.kind === AUDIO_KIND.LETTER_SOUND) {
    if (!entry || entry.kind !== AUDIO_KIND.LETTER_SOUND) {
      onStatus?.(AUDIO_STATUS.PHONEME_PENDING);
      emitAudioEvent(options, AUDIO_EVENT.PHONEME_PENDING, {
        key: target.key,
        ipa: target.ipa || "",
      });
      onPending?.(target);
      onError?.(new Error("phoneme recording pending human listening review"));
      return false;
    }
    const started = playLearningAudio({ ...entry, key: target.key }, {
      AudioImpl,
      onPlayEvent,
      onEnd,
      onError: (error) => {
        onStatus?.(AUDIO_STATUS.PHONEME_PENDING);
        emitAudioEvent(options, AUDIO_EVENT.PHONEME_PENDING, {
          key: target.key,
          ipa: target.ipa || "",
        });
        onPending?.(target);
        onError?.(error);
      },
    });
    if (started) {
      onStatus?.(AUDIO_STATUS.PLAYING);
      return true;
    }
    onStatus?.(AUDIO_STATUS.PHONEME_PENDING);
    onPending?.(target);
    onError?.(new Error("phoneme recording unavailable"));
    return false;
  }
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
  if (!target.ttsText) {
    onStatus?.(AUDIO_STATUS.PHONEME_PENDING);
    onPending?.(target);
    return false;
  }
  onStatus?.(AUDIO_STATUS.TTS_FALLBACK);
  return typeof speak === "function" ? speak(target.ttsText, onEnd) : false;
}

export function playLearningTargets(targets, options = {}) {
  const list = (Array.isArray(targets) ? targets : [targets]).filter(Boolean);
  if (!list.length) return false;
  const source = options.manifest ?? manifest;
  let index = 0;
  const next = () => {
    if (index >= list.length) {
      options.onEnd?.();
      return;
    }
    const target = list[index++];
    // 序列里的 pending 音素直接跳过并继续后续目标，避免整条跟读链停住。
    if (
      target.kind === AUDIO_KIND.LETTER_SOUND &&
      phonemeAudioState(target.key, source) === "pending"
    ) {
      options.onStatus?.(AUDIO_STATUS.PHONEME_PENDING);
      emitAudioEvent(options, AUDIO_EVENT.PHONEME_PENDING, {
        key: target.key,
        ipa: target.ipa || "",
      });
      options.onPending?.(target);
      next();
      return;
    }
    playLearningTarget(target, { ...options, onEnd: next });
  };
  next();
  return true;
}
