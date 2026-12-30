import {
  getSetting,
  isNetworkAllowed,
  subscribeStorage,
  getSettingStorageKey,
} from "./storage.js";
import { qsa } from "./ui.js";

let speakTimer = null;
let sentenceState = "idle";
let sentenceTextEl = null;
let sentenceTokens = [];
let sentenceFallbackTimer = null;
let sentenceFallbackDelayTimer = null;
let sentenceHighlightIndex = -1;
let sentenceStateHandler = null;
let sentenceBoundarySeen = false;

// Android 微信等环境可能保留 speechSynthesis 对象却无法真正出声，
// 因此必须区分「API 不存在 / 语音列表为空 / 引擎调用失败 / 播放成功 / 主动停止」。
export const SPEECH_STATUS = {
  UNSUPPORTED: "unsupported",
  NO_VOICES: "no-voices",
  ENGINE_ERROR: "engine-error",
  PLAYING: "playing",
  STOPPED: "stopped",
  IDLE: "idle",
};

export const SPEECH_MESSAGES = {
  [SPEECH_STATUS.UNSUPPORTED]: "当前浏览器不支持朗读。",
  [SPEECH_STATUS.NO_VOICES]: "这台设备暂时没有可用的英语语音，可以稍后再试或换用系统浏览器。",
  [SPEECH_STATUS.ENGINE_ERROR]: "这台设备暂时不能朗读英文。可以让家长帮忙读，或换用系统自带浏览器再试。",
};

// 语音「启动」等待窗口：speak() 调用后若在这段时间内没有收到 onstart，判定为静默失败
// （例如 Android 微信保留了 speechSynthesis 对象但不会真正出声）。
const SPEECH_START_TIMEOUT_MS = 2500;
// 语音启动后，按文本长度和语速估算最长朗读时长，避免长句被固定时长看门狗提前取消。
const SPEECH_MS_PER_WORD = 380;
const SPEECH_MS_PER_PAUSE = 180;
const SPEECH_DURATION_FACTOR = 1.7;
const SPEECH_DURATION_BUFFER_MS = 1500;
const SPEECH_MIN_DURATION_MS = 3000;
const SPEECH_MAX_DURATION_MS = 60000;

export function estimateSpeechDurationMs(text, rate = 1) {
  const source = String(text ?? "").trim();
  const words =
    source.match(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)?/g)?.length || 0;
  const pauses = source.match(/[,.;:!?，。；：！？]/g)?.length || 0;
  const safeRate =
    Number.isFinite(rate) && rate >= 0.5 && rate <= 2 ? rate : 1;
  const spokenMs = (words * SPEECH_MS_PER_WORD + pauses * SPEECH_MS_PER_PAUSE) / safeRate;
  const estimated = Math.round(
    spokenMs * SPEECH_DURATION_FACTOR + SPEECH_DURATION_BUFFER_MS,
  );
  return Math.min(
    SPEECH_MAX_DURATION_MS,
    Math.max(SPEECH_MIN_DURATION_MS, estimated),
  );
}

const speechStatusListeners = new Set();
let speechStatus = {
  status: SPEECH_STATUS.IDLE,
  reason: "",
  voicesCount: 0,
  message: "",
};
let voicesChangedBound = false;
let speakWatchdog = null;
let speakGeneration = 0;

export function getSpeechStatus() {
  return { ...speechStatus };
}

export function onSpeechStatusChange(listener) {
  if (typeof listener !== "function") return () => {};
  speechStatusListeners.add(listener);
  return () => speechStatusListeners.delete(listener);
}

function setSpeechStatus(status, reason = "", message = "") {
  let voicesCount = 0;
  try {
    voicesCount = safeGetVoices().length;
  } catch {}
  speechStatus = { status, reason, voicesCount, message };
  for (const listener of speechStatusListeners) {
    try {
      listener({ ...speechStatus });
    } catch {}
  }
}

export function safeGetVoices() {
  if (typeof speechSynthesis === "undefined") return [];
  try {
    const list = speechSynthesis.getVoices?.();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function stopSpeech() {
  speakGeneration += 1;
  if (speakWatchdog) {
    clearTimeout(speakWatchdog);
    speakWatchdog = null;
  }
  try {
    globalThis.speechSynthesis?.cancel?.();
  } catch {}
  setSpeechStatus(SPEECH_STATUS.STOPPED);
}

const SENTENCE_LABELS = {
  idle: "朗读整句",
  speaking: "暂停朗读",
  paused: "继续朗读",
};

export function getRate() {
  return getSetting("speed") === "slow" ? 0.6 : 1.0;
}

export function pickVoice(voicesInput = null) {
  const allowRemote = isNetworkAllowed();
  const allVoices = voicesInput === null ? safeGetVoices() : voicesInput;
  const voices = allVoices.filter(
    (voice) => allowRemote || voice.localService === true,
  );
  if (!voices.length) return null;
  const blacklist =
    "Zarvox,Bad,Whisper,Boing,Bells,Trinoids,Cellos,Pipe,Organ,Deranged,Hysterical,Superstar,Wobble,Bubbles,Good News,Jester,Junior,Ralph,Kathy,Fred,Princess,Albert,Bruce,Bahh,Eddy,Flo,Grandma,Grandpa,Reed,Rocko,Sandy,Shelley,Snoop".split(
      ",",
    );
  const isBad = (name) => blacklist.some((item) => name.indexOf(item) >= 0);
  const prefs = [
    "Samantha (Premium)",
    "Samantha (Enhanced)",
    "Ava (Premium)",
    "Ava (Enhanced)",
    "Allison (Premium)",
    "Allison (Enhanced)",
    "Susan (Premium)",
    "Susan (Enhanced)",
    "Microsoft Aria Online",
    "Microsoft Jenny Online",
    "Microsoft Guy Online",
    "Google US English",
    "Google UK English Female",
    "Samantha",
    "Ava",
    "Allison",
    "Susan",
    "Karen",
    "Moira",
    "Tessa",
    "Fiona",
    "Daniel",
    "Alex",
  ];

  for (const pref of prefs) {
    const voice = voices.find(
      (item) => item.name === pref || item.name.indexOf(pref) >= 0,
    );
    if (voice && voice.lang.startsWith("en")) {
      return voice;
    }
  }

  return (
    voices.find(
      (item) =>
        item.lang === "en-US" && !item.localService && !isBad(item.name),
    ) ||
    voices.find((item) => item.lang === "en-US" && !isBad(item.name)) ||
    voices.find((item) => item.lang.startsWith("en") && !isBad(item.name)) ||
    null
  );
}

function createUtterance(
  text,
  onUnavailable = (message) => globalThis.alert?.(message),
  options = {},
) {
  if (
    typeof speechSynthesis === "undefined" ||
    typeof SpeechSynthesisUtterance === "undefined"
  ) {
    const message = SPEECH_MESSAGES[SPEECH_STATUS.UNSUPPORTED];
    setSpeechStatus(SPEECH_STATUS.UNSUPPORTED, "api-missing", message);
    onUnavailable?.(message, SPEECH_STATUS.UNSUPPORTED);
    options.onStatus?.(SPEECH_STATUS.UNSUPPORTED);
    return null;
  }
  const voices = safeGetVoices();
  const voice = pickVoice(voices);
  if (!voice && !isNetworkAllowed()) {
    const message = "仅离线模式需要本机英语语音。请在设备设置中安装英语语音后重试。";
    setSpeechStatus(SPEECH_STATUS.NO_VOICES, "offline-no-local-voice", message);
    onUnavailable?.(message, SPEECH_STATUS.NO_VOICES);
    options.onStatus?.(SPEECH_STATUS.NO_VOICES);
    return null;
  }
  let utterance;
  try {
    utterance = new SpeechSynthesisUtterance(text);
  } catch (error) {
    const message = SPEECH_MESSAGES[SPEECH_STATUS.ENGINE_ERROR];
    setSpeechStatus(SPEECH_STATUS.ENGINE_ERROR, "construct-failed", message);
    onUnavailable?.(message, SPEECH_STATUS.ENGINE_ERROR);
    options.onStatus?.(SPEECH_STATUS.ENGINE_ERROR);
    return null;
  }
  utterance.lang = "en-US";
  utterance.rate = getRate();
  utterance.pitch = 1.0;
  if (voice) utterance.voice = voice;
  // 语音列表可能异步初始化；此处记录状态但仍尝试调用，借助 onerror/看门狗识别静默失败。
  setSpeechStatus(
    voices.length ? SPEECH_STATUS.PLAYING : SPEECH_STATUS.NO_VOICES,
    voices.length ? "voices-ready" : "voices-empty",
  );
  return utterance;
}

export function speak(text, onEnd, options = {}) {
  const notifyFailure = (status, reason) => {
    const message = SPEECH_MESSAGES[status];
    setSpeechStatus(status, reason, message);
    options.onError?.(message, status);
    options.onStatus?.(status);
    if (options.onUnavailable) options.onUnavailable(message, status);
    else if (status === SPEECH_STATUS.UNSUPPORTED) globalThis.alert?.(message);
  };
  const utterance = createUtterance(text, options.onUnavailable, options);
  if (!utterance) return false;
  if (speakWatchdog) {
    clearTimeout(speakWatchdog);
    speakWatchdog = null;
  }
  try {
    speechSynthesis.cancel();
  } catch {}
  // 代际标记：新的 speak()/stopSpeech() 之后，旧语音的异步回调不能再改写播放状态。
  const generation = ++speakGeneration;
  const isCurrent = () => generation === speakGeneration;
  let settled = false;
  let started = false;
  const startWatchdog = options.watchdog !== false;
  const clearWatchdog = () => {
    if (speakWatchdog) {
      clearTimeout(speakWatchdog);
      speakWatchdog = null;
    }
  };
  const finish = (status, reason) => {
    if (settled || !isCurrent()) return;
    settled = true;
    clearWatchdog();
    if (status === SPEECH_STATUS.ENGINE_ERROR) notifyFailure(status, reason);
    else if (status === SPEECH_STATUS.IDLE) setSpeechStatus(status, reason);
  };
  const armWatchdog = (delay, reason) => {
    clearWatchdog();
    speakWatchdog = setTimeout(() => {
      speakWatchdog = null;
      finish(SPEECH_STATUS.ENGINE_ERROR, reason);
      try {
        speechSynthesis.cancel();
      } catch {}
    }, delay);
  };
  // onstart 表示引擎真正开始朗读：此时才切换到按文本长度估算的「结束」看门狗，
  // 长句不会再被固定的 2.5 秒窗口提前取消。
  utterance.onstart = () => {
    if (settled || !isCurrent()) return;
    started = true;
    setSpeechStatus(SPEECH_STATUS.PLAYING, "onstart");
    if (startWatchdog) {
      armWatchdog(
        estimateSpeechDurationMs(text, utterance.rate),
        "no-onend-watchdog",
      );
    }
  };
  utterance.onend = () => {
    if (!isCurrent()) return;
    finish(SPEECH_STATUS.IDLE, "onend");
    onEnd?.();
  };
  utterance.onerror = (event) => {
    if (!isCurrent()) return;
    const reason = event?.error || "utterance-onerror";
    finish(SPEECH_STATUS.ENGINE_ERROR, reason);
    onEnd?.();
  };
  try {
    speechSynthesis.speak(utterance);
  } catch (error) {
    finish(SPEECH_STATUS.ENGINE_ERROR, "speak-throw");
    return false;
  }
  // 若 speak() 内同步触发了 onstart，则已切换到朗读时长看门狗，不再重复计时。
  if (startWatchdog && !started) {
    armWatchdog(SPEECH_START_TIMEOUT_MS, "no-start-watchdog");
  }
  return true;
}

export function speakWordN(word, el) {
  if (speakTimer) {
    clearTimeout(speakTimer);
    speakTimer = null;
  }
  globalThis.speechSynthesis?.cancel();
  qsa(".word-card.speaking").forEach((card) =>
    card.classList.remove("speaking"),
  );
  if (el) el.classList.add("speaking");
  const repeat = getSetting("repeat");
  let count = 0;
  const go = () => {
    if (count >= repeat) {
      if (el) el.classList.remove("speaking");
      return;
    }
    count++;
    const spoken = speak(word, () => {
      speakTimer = setTimeout(go, 380);
    });
    if (!spoken) el?.classList.remove("speaking");
  };
  go();
}

export function speakSentence(text) {
  startSentenceSpeech(text);
}

export function getSentenceSpeechState() {
  return sentenceState;
}

export function getSentenceSpeechLabel(state = sentenceState) {
  return SENTENCE_LABELS[state] || SENTENCE_LABELS.idle;
}

export function renderSpeakableText(el, text) {
  if (!el) return [];
  el.replaceChildren();
  const source = String(text || "");
  const tokens = [];
  const re = /[a-zA-Z]+(?:['’][a-zA-Z]+)?/g;
  let last = 0;
  let match;
  while ((match = re.exec(source))) {
    if (match.index > last)
      el.appendChild(document.createTextNode(source.slice(last, match.index)));
    const span = document.createElement("span");
    span.className = "speech-token";
    span.dataset.speechToken = String(tokens.length);
    span.textContent = match[0];
    el.appendChild(span);
    tokens.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
      el: span,
    });
    last = match.index + match[0].length;
  }
  if (last < source.length)
    el.appendChild(document.createTextNode(source.slice(last)));
  return tokens;
}

export function clearSentenceHighlight() {
  sentenceTextEl
    ?.querySelectorAll?.(".speaking-word")
    .forEach((item) => item.classList.remove("speaking-word"));
  sentenceHighlightIndex = -1;
}

export function highlightSentenceToken(index) {
  if (!sentenceTokens.length) return;
  sentenceTokens.forEach((token, i) =>
    token.el.classList.toggle("speaking-word", i === index),
  );
  sentenceHighlightIndex = index;
}

export function resetSentenceSpeech() {
  clearSentenceTimers();
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  clearSentenceHighlight();
  setSentenceState("idle");
}

export function toggleSentenceSpeech(text, options = {}) {
  if (sentenceState === "speaking") {
    pauseSentenceSpeech();
    return sentenceState;
  }
  if (sentenceState === "paused") {
    resumeSentenceSpeech();
    return sentenceState;
  }
  startSentenceSpeech(text, options);
  return sentenceState;
}

export function startSentenceSpeech(text, options = {}) {
  const utterance = createUtterance(text, options.onUnavailable);
  if (!utterance) return;
  clearSentenceTimers();
  sentenceStateHandler = options.onStateChange || sentenceStateHandler;
  sentenceTextEl = options.textEl || sentenceTextEl;
  sentenceTokens = sentenceTextEl
    ? renderSpeakableText(sentenceTextEl, options.displayText || text)
    : [];
  sentenceHighlightIndex = -1;
  sentenceBoundarySeen = false;

  speechSynthesis.cancel();
  qsa(".word-card.sentence-active").forEach((card) =>
    card.classList.remove("sentence-active"),
  );

  const cards = qsa("#word-list .word-card");
  const cardByWord = {};
  cards.forEach((card) => {
    const word = card.querySelector(".word-en");
    if (word) {
      const key = word.textContent.trim().toLowerCase();
      if (!cardByWord[key]) cardByWord[key] = card;
    }
  });
  const tokens = (text.match(/[a-z]+(?:['’][a-z]+)*/gi) || []).map((token) =>
    token.toLowerCase().replaceAll("’", "'"),
  );
  let lastCard = null;

  utterance.onboundary = (event) => {
    if (event.name && event.name !== "word") return;
    sentenceBoundarySeen = true;
    clearSentenceTimers();
    const tokenIndex = getSentenceTokenIndex(event.charIndex);
    if (tokenIndex >= 0) highlightSentenceToken(tokenIndex);
    const word =
      sentenceTokens[tokenIndex]?.text.toLowerCase().replaceAll("’", "'") ||
      tokens[tokenIndex];
    if (!word) return;
    const card = cardByWord[word];
    if (lastCard && lastCard !== card)
      lastCard.classList.remove("sentence-active");
    if (card) {
      card.classList.add("sentence-active");
      lastCard = card;
      const rect = card.getBoundingClientRect();
      if (rect.top < 80 || rect.bottom > window.innerHeight - 80) {
        const y =
          rect.top + window.scrollY - window.innerHeight / 2 + rect.height / 2;
        window.scrollTo({ top: y, behavior: "smooth" });
      }
    }
  };
  utterance.onend = utterance.onerror = () => {
    qsa(".word-card.sentence-active").forEach((card) =>
      card.classList.remove("sentence-active"),
    );
    clearSentenceTimers();
    clearSentenceHighlight();
    setSentenceState("idle");
  };
  setSentenceState("speaking");
  if (sentenceTokens.length) {
    highlightSentenceToken(0);
    scheduleFallbackHighlight();
  }
  speechSynthesis.speak(utterance);
}

export function pauseSentenceSpeech() {
  if (typeof speechSynthesis !== "undefined") speechSynthesis.pause();
  clearSentenceTimers();
  setSentenceState("paused");
}

export function resumeSentenceSpeech() {
  if (typeof speechSynthesis !== "undefined") speechSynthesis.resume();
  setSentenceState("speaking");
  if (!sentenceBoundarySeen) scheduleFallbackHighlight();
}

function clearSentenceTimers() {
  if (sentenceFallbackTimer) {
    clearInterval(sentenceFallbackTimer);
    sentenceFallbackTimer = null;
  }
  if (sentenceFallbackDelayTimer) {
    clearTimeout(sentenceFallbackDelayTimer);
    sentenceFallbackDelayTimer = null;
  }
}

function getSentenceTokenIndex(charIndex) {
  const index = Number(charIndex);
  if (!sentenceTokens.length || !Number.isFinite(index)) return -1;
  for (let i = 0; i < sentenceTokens.length; i++) {
    const token = sentenceTokens[i];
    if (index >= token.start && index < token.end) return i;
    if (index < token.start) return i;
  }
  return sentenceTokens.length - 1;
}

function scheduleFallbackHighlight() {
  if (
    !sentenceTokens.length ||
    sentenceBoundarySeen ||
    sentenceFallbackTimer ||
    sentenceFallbackDelayTimer
  )
    return;
  sentenceFallbackDelayTimer = setTimeout(() => {
    sentenceFallbackDelayTimer = null;
    if (!sentenceBoundarySeen && sentenceState === "speaking")
      startFallbackHighlight();
  }, 900);
}

function startFallbackHighlight() {
  if (!sentenceTokens.length || sentenceFallbackTimer) return;
  sentenceFallbackTimer = setInterval(
    () => {
      if (sentenceState !== "speaking") return;
      const next = Math.min(
        sentenceTokens.length - 1,
        sentenceHighlightIndex + 1,
      );
      highlightSentenceToken(next);
      if (next >= sentenceTokens.length - 1) {
        clearInterval(sentenceFallbackTimer);
        sentenceFallbackTimer = null;
      }
    },
    Math.max(280, 560 / getRate()),
  );
}

function setSentenceState(state) {
  sentenceState = state;
  sentenceStateHandler?.(state);
}

export function setupVoices() {
  if (typeof speechSynthesis === "undefined") {
    setSpeechStatus(SPEECH_STATUS.UNSUPPORTED, "api-missing");
    return;
  }
  void safeGetVoices();
  if (!voicesChangedBound) {
    voicesChangedBound = true;
    try {
      speechSynthesis.addEventListener?.("voiceschanged", () => {
        const voices = safeGetVoices();
        setSpeechStatus(
          voices.length ? SPEECH_STATUS.PLAYING : SPEECH_STATUS.NO_VOICES,
          voices.length ? "voiceschanged-ready" : "voiceschanged-empty",
        );
      });
    } catch {}
  }
  subscribeStorage(({ key, value }) => {
    if (
      key === getSettingStorageKey("offlineOnly") &&
      (value === true || !isNetworkAllowed())
    ) {
      clearTimeout(speakTimer);
      resetSentenceSpeech();
      qsa(".word-card.speaking").forEach((card) =>
        card.classList.remove("speaking"),
      );
    }
  });
}
