// ---------------------------------------------------------------------------
// 地道英语口语屋 · 词库页控制器（阶段3 第一批）
// 真实交互：年级/分类筛选、发音、加入/移出生词本、学习记录本地保存。
// ---------------------------------------------------------------------------

import {
  ALL,
  LEVELS,
  LEVEL_LABELS,
  filterWords,
  getCategories,
  getVocabProgress,
  getVocabProgressSummary,
  loadKidsVocab,
  recordVocabActivity,
} from "../kids-vocab.js";
import { isStarred, toggleStar } from "../wordbook.js";
import { createEmptyState, SPEAKER_SVG, STAR_SVG, STAR_OUTLINE } from "../ui.js";

const FILTER_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>';

export function createKidsVocabController({ announce, speak }) {
  let vocab = null;
  let level = ALL;
  let category = ALL;
  let query = "";

  function status(message) {
    announce?.(message);
  }

  function makeChip(label, value, group) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "kv-chip";
    button.dataset.group = group;
    button.dataset.value = value;
    button.textContent = label;
    const active =
      group === "level" ? level === value : category === value;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
    return button;
  }

  function renderFilters() {
    const levelWrap = document.getElementById("kv-levels");
    const catWrap = document.getElementById("kv-categories");
    if (!levelWrap || !catWrap) return;

    levelWrap.replaceChildren();
    levelWrap.appendChild(makeChip("全部", ALL, "level"));
    for (const key of LEVELS) {
      levelWrap.appendChild(makeChip(`${key} ${LEVEL_LABELS[key]}`, key, "level"));
    }

    catWrap.replaceChildren();
    const icon = document.createElement("span");
    icon.className = "kv-filter-icon";
    icon.innerHTML = FILTER_SVG;
    catWrap.appendChild(icon);
    catWrap.appendChild(makeChip("全部分类", ALL, "category"));
    for (const { category: name, count } of getCategories(vocab?.words || [])) {
      catWrap.appendChild(makeChip(`${name} ${count}`, name, "category"));
    }
  }

  function renderSummary() {
    const el = document.getElementById("kv-summary");
    if (!el) return;
    const summary = getVocabProgressSummary();
    const total = vocab?.words.length || 0;
    el.replaceChildren();
    for (const [value, label] of [
      [total, "收录单词"],
      [summary.learned, "已学习"],
      [summary.speaks, "发音次数"],
    ]) {
      const wrap = document.createElement("div");
      wrap.className = "kv-stat";
      const num = document.createElement("div");
      num.className = "kv-stat-num";
      num.textContent = value;
      const text = document.createElement("div");
      text.className = "kv-stat-label";
      text.textContent = label;
      wrap.append(num, text);
      el.appendChild(wrap);
    }
  }

  function makeCard(word, index) {
    const card = document.createElement("div");
    card.className = "kv-card";
    card.dataset.word = word.word;
    card.style.animationDelay = `${Math.min(index * 0.02, 0.3)}s`;

    const top = document.createElement("div");
    top.className = "kv-card-top";
    const num = document.createElement("span");
    num.className = "kv-num";
    num.textContent = String(index + 1).padStart(2, "0");
    const wordEn = document.createElement("span");
    wordEn.className = "kv-word-en";
    wordEn.textContent = word.word;
    const tags = document.createElement("span");
    tags.className = "kv-tags";
    const levelTag = document.createElement("span");
    levelTag.className = "kv-tag kv-tag-level";
    levelTag.textContent = word.level;
    const catTag = document.createElement("span");
    catTag.className = "kv-tag kv-tag-cat";
    catTag.textContent = word.category;
    const posTag = document.createElement("span");
    posTag.className = "kv-tag kv-tag-pos";
    posTag.textContent = word.pos;
    tags.append(levelTag, catTag, posTag);
    top.append(num, wordEn, tags);

    const phonetic = document.createElement("div");
    phonetic.className = "kv-phonetic";
    phonetic.textContent = word.phonetic;

    const meaning = document.createElement("div");
    meaning.className = "kv-meaning";
    meaning.textContent = word.meaning;

    const example = document.createElement("div");
    example.className = "kv-example";
    const exEn = document.createElement("div");
    exEn.className = "kv-example-en";
    exEn.textContent = word.example;
    const exZh = document.createElement("div");
    exZh.className = "kv-example-zh";
    exZh.textContent = word.exampleZh;
    example.append(exEn, exZh);

    const actions = document.createElement("div");
    actions.className = "kv-card-actions";

    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.className = "btn-action moss kv-speak";
    speakBtn.innerHTML = `${SPEAKER_SVG}<span>发音</span>`;
    speakBtn.setAttribute("aria-label", `朗读 ${word.word}`);
    speakBtn.addEventListener("click", () => {
      speak(word.word);
      recordVocabActivity(word.word, "speak");
      card.classList.add("speaking");
      setTimeout(() => card.classList.remove("speaking"), 900);
      status(`正在朗读 ${word.word}`);
    });

    const exSpeakBtn = document.createElement("button");
    exSpeakBtn.type = "button";
    exSpeakBtn.className = "btn-action moss kv-speak-ex";
    exSpeakBtn.innerHTML = `${SPEAKER_SVG}<span>读例句</span>`;
    exSpeakBtn.setAttribute("aria-label", `朗读例句 ${word.word}`);
    exSpeakBtn.addEventListener("click", () => {
      speak(word.example);
      recordVocabActivity(word.word, "speak");
      status(`正在朗读 ${word.word} 的例句`);
    });

    const starBtn = document.createElement("button");
    starBtn.type = "button";
    starBtn.className = "kv-star";
    const starred = isStarred(word.word);
    starBtn.classList.toggle("active", starred);
    starBtn.innerHTML = starred ? STAR_SVG : STAR_OUTLINE;
    starBtn.setAttribute(
      "aria-label",
      starred ? `将 ${word.word} 移出生词本` : `收藏 ${word.word} 到生词本`,
    );
    starBtn.addEventListener("click", async (event) => {
      event.stopPropagation();
      const nowStarred = isStarred(word.word);
      const result = await toggleStar(
        word.word,
        word.meaning,
        word.example,
        !nowStarred,
      );
      if (result == null) {
        status("保存失败，请检查浏览器存储空间");
        return;
      }
      if (!nowStarred) recordVocabActivity(word.word, "star");
      const saved = isStarred(word.word);
      starBtn.classList.toggle("active", saved);
      starBtn.innerHTML = saved ? STAR_SVG : STAR_OUTLINE;
      starBtn.setAttribute(
        "aria-label",
        saved ? `将 ${word.word} 移出生词本` : `收藏 ${word.word} 到生词本`,
      );
      status(saved ? `已收藏 ${word.word}` : `已移出生词本：${word.word}`);
    });

    actions.append(speakBtn, exSpeakBtn, starBtn);
    card.append(top, phonetic, meaning, example, actions);
    return card;
  }

  function renderList() {
    const list = document.getElementById("kv-list");
    const count = document.getElementById("kv-count");
    if (!list) return;
    if (!vocab) {
      list.replaceChildren(
        createEmptyState("正在准备词库", "第一次打开需要一点点时间"),
      );
      return;
    }
    const q = query.trim().toLowerCase();
    const visible = filterWords(vocab.words, { level, category }).filter(
      (word) =>
        !q ||
        word.word.includes(q) ||
        word.meaning.includes(query.trim()) ||
        word.category.includes(query.trim()),
    );
    if (count) {
      count.textContent = `显示 ${visible.length} / ${vocab.words.length} 个单词`;
    }
    if (!visible.length) {
      list.replaceChildren(
        createEmptyState("没有找到单词", "换个年级或分类试试看"),
      );
      return;
    }
    list.replaceChildren(...visible.map((word, i) => makeCard(word, i)));
  }

  function render() {
    renderFilters();
    renderSummary();
    renderList();
  }

  function onFilterClick(event) {
    const chip = event.target.closest(".kv-chip");
    if (!chip) return;
    if (chip.dataset.group === "level") level = chip.dataset.value;
    else if (chip.dataset.group === "category") category = chip.dataset.value;
    render();
  }

  function setup() {
    document.getElementById("kv-levels")?.addEventListener("click", onFilterClick);
    document
      .getElementById("kv-categories")
      ?.addEventListener("click", onFilterClick);
    document.getElementById("kv-search")?.addEventListener("input", (event) => {
      query = event.target.value || "";
      renderList();
    });
    loadKidsVocab().then((data) => {
      vocab = data;
      if (!document.getElementById("pg-vocab")?.hidden) render();
    });
  }

  function onStateChange(state, change) {
    if (!change || !["all", "wordbook"].includes(change.scope)) return;
    const page = document.getElementById("pg-vocab");
    if (!page || page.hidden || !vocab) return;
    // 收藏状态可能在单词本页被改变，回到词库时同步星标。
    const saved = new Set((state.wordbook || []).map((item) => item.w));
    document.querySelectorAll("#kv-list .kv-card").forEach((card) => {
      const btn = card.querySelector(".kv-star");
      if (!btn) return;
      const active = saved.has(card.dataset.word);
      btn.classList.toggle("active", active);
      btn.innerHTML = active ? STAR_SVG : STAR_OUTLINE;
      btn.setAttribute(
        "aria-label",
        active
          ? `将 ${card.dataset.word} 移出生词本`
          : `收藏 ${card.dataset.word} 到生词本`,
      );
    });
    renderSummary();
  }

  return { setup, render, onStateChange };
}
