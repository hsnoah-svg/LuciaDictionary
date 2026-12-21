// ---------------------------------------------------------------------------
// 地道英语口语屋 · 生活情景口语数据层（阶段3 第三批）
// 内容基准：v0.4-sample-final 的 conversation-curriculum.json，逐字使用。
// 本批只启用 t01 / t05 两个完整对话主题，其余主题仍为大纲，不开发。
// 进度只存句子收藏/已学/完成状态，不采集儿童个人信息或录音。
// ---------------------------------------------------------------------------

import {
  loadJsonAsset,
  readStoredJson,
  subscribeStorage,
  writeStoredJson,
} from "./storage.js";

export const CONVERSATION_ASSET = "assets/conversation-curriculum.json";
export const CONVERSATION_PROGRESS_KEY = "kids-conversation-progress";
export const CONVERSATION_TOPIC_IDS = ["t01", "t05"];

function normalizeLine(raw) {
  return {
    speaker: String(raw?.speaker || ""),
    en: String(raw?.en || ""),
    cn: String(raw?.cn || ""),
  };
}

function normalizeTopic(raw) {
  if (!raw || !CONVERSATION_TOPIC_IDS.includes(raw.id)) return null;
  return {
    id: String(raw.id),
    title: String(raw.title || ""),
    titleZh: String(raw.titleZh || ""),
    visual: String(raw.visual || ""),
    scene: String(raw.scene || ""),
    objectives: Array.isArray(raw.objectives) ? raw.objectives.map(String) : [],
    dialogue: Array.isArray(raw.dialogue) ? raw.dialogue.map(normalizeLine) : [],
    keyExpressions: Array.isArray(raw.keyExpressions)
      ? raw.keyExpressions.map((item) => ({
          en: String(item?.en || ""),
          cn: String(item?.cn || ""),
          tip: String(item?.tip || ""),
        }))
      : [],
    shadowing: Array.isArray(raw.shadowing)
      ? raw.shadowing.map((item) => ({
          en: String(item?.en || ""),
          cn: String(item?.cn || ""),
          tip: String(item?.tip || ""),
        }))
      : [],
    rolePlay:
      raw.rolePlay && typeof raw.rolePlay === "object" ? raw.rolePlay : null,
  };
}

export function normalizeConversations(data) {
  const raw = Array.isArray(data?.detailed_topics) ? data.detailed_topics : [];
  const topics = [];
  for (const id of CONVERSATION_TOPIC_IDS) {
    const item = normalizeTopic(raw.find((topic) => topic?.id === id));
    if (item && item.dialogue.length) topics.push(item);
  }
  return {
    meta: data?.meta && typeof data.meta === "object" ? data.meta : {},
    topics,
  };
}

function safeCount(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

function normalizeMarks(raw) {
  const values = Array.isArray(raw) ? raw : [];
  return values.filter((v) => typeof v === "string" && /^[lk]\d+$/.test(v));
}

function normalizeTopicProgress(raw) {
  return {
    learned: normalizeMarks(raw?.learned),
    favorites: normalizeMarks(raw?.favorites),
    done: raw?.done === true,
    t: safeCount(raw?.t),
  };
}

export function normalizeConversationProgress(value) {
  const source =
    value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const out = {};
  for (const id of CONVERSATION_TOPIC_IDS) {
    if (source[id]) out[id] = normalizeTopicProgress(source[id]);
  }
  return out;
}

let progressCache = null;

subscribeStorage(({ key, external }) => {
  if (external && (key === CONVERSATION_PROGRESS_KEY || key === null))
    progressCache = null;
});

export function invalidateConversationProgressCache() {
  progressCache = null;
}

export function getConversationProgress() {
  if (!progressCache) {
    progressCache = normalizeConversationProgress(
      readStoredJson(CONVERSATION_PROGRESS_KEY, {}),
    );
  }
  return progressCache;
}

export function getTopicProgress(id) {
  if (!CONVERSATION_TOPIC_IDS.includes(id)) return null;
  const all = getConversationProgress();
  return all[id] || normalizeTopicProgress(null);
}

function persist(all) {
  const ok = writeStoredJson(CONVERSATION_PROGRESS_KEY, all);
  if (!ok) progressCache = null;
  return ok;
}

// kind 为 "learned" 或 "favorites"；markKey 形如 l0 / k1。
export function toggleConversationMark(
  topicId,
  markKey,
  kind = "learned",
  now = Date.now(),
) {
  if (!CONVERSATION_TOPIC_IDS.includes(topicId)) return false;
  if (!/^[lk]\d+$/.test(String(markKey || ""))) return false;
  if (kind !== "learned" && kind !== "favorites") return false;
  const all = getConversationProgress();
  const prev = all[topicId] || normalizeTopicProgress(null);
  const list = [...prev[kind]];
  const index = list.indexOf(markKey);
  if (index >= 0) list.splice(index, 1);
  else list.push(markKey);
  all[topicId] = { ...prev, [kind]: list, t: now };
  return persist(all);
}

export function completeConversation(topicId, now = Date.now()) {
  if (!CONVERSATION_TOPIC_IDS.includes(topicId)) return false;
  const all = getConversationProgress();
  const prev = all[topicId] || normalizeTopicProgress(null);
  all[topicId] = { ...prev, done: true, t: now };
  return persist(all);
}

export function isConversationDone(topicId) {
  return getTopicProgress(topicId)?.done === true;
}

let conversationPromise = null;
let conversationCache = null;

export function loadConversations() {
  if (conversationCache) return Promise.resolve(conversationCache);
  if (!conversationPromise) {
    conversationPromise = loadJsonAsset(CONVERSATION_ASSET, null).then(
      (data) => {
        const normalized = normalizeConversations(data);
        if (normalized.topics.length === CONVERSATION_TOPIC_IDS.length) {
          conversationCache = normalized;
        } else {
          conversationPromise = null;
        }
        return conversationCache;
      },
    );
  }
  return conversationPromise;
}

export function getConversationSummary() {
  const done = CONVERSATION_TOPIC_IDS.filter((id) => isConversationDone(id)).length;
  return { done, total: CONVERSATION_TOPIC_IDS.length };
}

export function getSpeakerLabel(topic, speaker) {
  const roles = topic?.rolePlay?.roles || [];
  if (topic?.id === "t01") {
    if (speaker === "A") return roles[0] || "小朋友A";
    if (speaker === "B") return roles[1] || "小朋友B";
  }
  if (topic?.id === "t05") {
    const map = { Waiter: "服务员", Mom: "妈妈", Kid: "小朋友（顾客）" };
    return map[speaker] || speaker;
  }
  return speaker;
}
