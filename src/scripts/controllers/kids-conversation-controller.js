// ---------------------------------------------------------------------------
// 地道英语口语屋 · 生活情景口语控制器（阶段3 第三批）
// 只使用 v0.4 的 t01 / t05 原始对话，不改写句子。
// 逐句播放/重复/上一句/下一句、逐句与完整对话模式、收藏/已学、完成状态。
// ---------------------------------------------------------------------------

import {
  completeConversation,
  getConversationSummary,
  getSpeakerLabel,
  getTopicProgress,
  loadConversations,
  toggleConversationMark,
} from "../kids-conversation.js";
import { conversationLineTarget } from "../learning-audio.js";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// speakLine(target, onEnd, onFailure) 由上层注入 learning-audio.js 统一路由：
// 固定口语 20 句优先 MP3，缺失/失败安全降级 TTS；返回 "mp3" / "tts" / false。
// stopLineAudio 用于复用既有停止机制，保证连续播放/切页时无后台音频残留。
export function createKidsConversationController({
  announce,
  speak,
  speakLine,
  stopLineAudio,
}) {
  let data = null;
  let activeTopic = null;
  let index = 0;
  let mode = "line";
  let playAllToken = 0;
  let playAllTimer = null;

  function status(message) {
    announce?.(message);
  }

  function speakStatus(message, tone = "") {
    document.querySelectorAll(".kc-speak-status").forEach((box) => {
      box.className = "kc-speak-status" + (tone ? " " + tone : "");
      box.textContent = message;
    });
  }

  function stopPlayAll() {
    playAllToken++;
    if (playAllTimer) clearTimeout(playAllTimer);
    playAllTimer = null;
    globalThis.speechSynthesis?.cancel?.();
    // 同时停止 learning-audio.js 管理的 MP3（切页、主动停止、切句共用）。
    stopLineAudio?.();
    const button = document.getElementById("kc-play-all");
    if (button) {
      button.textContent = "▶️ 播放完整对话";
      button.dataset.playing = "false";
    }
  }

  function speakOnce(text, target = null) {
    if (!text) return;
    stopPlayAll();
    let fellBack = false;
    const onDone = () =>
      speakStatus(fellBack ? "本机语音朗读完成（MP3 暂不可用）" : "这句播放完成啦");
    const ok = target && typeof speakLine === "function"
      ? speakLine(
          target,
          onDone,
          () => {
            speakStatus("音频暂时无法播放，可以让家长帮忙读，或换用系统自带浏览器再试。", "warn");
            status("当前设备不支持英文朗读");
          },
          (routeStatus) => {
            if (routeStatus === "tts-fallback") {
              fellBack = true;
              speakStatus("MP3 暂不可用，已切换为本机语音朗读…", "warn");
            }
          },
        )
      : speak(text, onDone);
    if (ok === false) {
      speakStatus(
        "这台设备暂时不能朗读英文。可以让家长帮忙读，或换用系统自带浏览器再试。",
        "warn",
      );
      status("当前设备不支持英文朗读");
      return;
    }
    speakStatus("🔊 正在播放，注意听哦…");
  }

  function renderProgress() {
    const wrap = document.getElementById("kc-progress");
    if (!wrap) return;
    const summary = getConversationSummary();
    wrap.replaceChildren();
    const title = el("div", "kc-progress-title", "💬 我的口语进度");
    const bar = el("div", "kc-progress-bar");
    const fill = el("div", "kc-progress-fill");
    fill.style.width = `${(summary.done / summary.total) * 100}%`;
    bar.appendChild(fill);
    const text = el(
      "div",
      "kc-progress-text",
      `已完成 ${summary.done} / ${summary.total} 个情景`,
    );
    wrap.append(title, bar, text);
  }

  function renderTopicList() {
    const list = document.getElementById("kc-topic-list");
    if (!list || !data) return;
    list.replaceChildren();
    for (const topic of data.topics) {
      const progress = getTopicProgress(topic.id);
      const card = el("button", "kc-topic-card" + (progress.done ? " done" : ""));
      card.type = "button";
      card.dataset.topic = topic.id;
      const badge = el("span", "kc-topic-icon", topic.visual.slice(0, 2));
      const body = el("span", "kc-topic-body");
      const name = el("span", "kc-topic-name", `${topic.titleZh} · ${topic.title}`);
      const desc = el("span", "kc-topic-desc", topic.scene);
      const state = el(
        "span",
        "kc-topic-state" + (progress.done ? " finished" : ""),
        progress.done
          ? `✅ 已完成 · 已学 ${progress.learned.length} 句`
          : `${topic.dialogue.length} 句对话 · 等你来练`,
      );
      body.append(name, desc, state);
      const arrow = el("span", "kc-topic-arrow", "›");
      card.append(badge, body, arrow);
      card.addEventListener("click", () => openTopic(topic.id));
      list.appendChild(card);
    }
  }

  function showHome() {
    stopPlayAll();
    activeTopic = null;
    document.getElementById("kc-home").hidden = false;
    document.getElementById("kc-detail").hidden = true;
    renderProgress();
    renderTopicList();
  }

  function openTopic(id) {
    const topic = data?.topics.find((item) => item.id === id);
    if (!topic) return;
    stopPlayAll();
    activeTopic = topic;
    index = 0;
    mode = "line";
    document.getElementById("kc-home").hidden = true;
    document.getElementById("kc-detail").hidden = false;
    const head = document.getElementById("kc-detail-head");
    head.replaceChildren();
    const visualIcon = String(topic.visual || "").split(" ")[0] || "💬";
    head.append(
      el("h3", "kc-detail-title", `${visualIcon} ${topic.titleZh}`),
      el("div", "kc-detail-en", topic.title),
      el("div", "kc-scene", topic.scene),
    );
    renderMode();
    renderLine();
    renderFull();
    renderKeyExpressions();
    renderFinish();
    document.getElementById("kc-detail").scrollIntoView({ behavior: "smooth" });
  }

  function renderMode() {
    const wrap = document.getElementById("kc-mode");
    if (!wrap) return;
    wrap.replaceChildren();
    const line = el("button", "kc-mode-btn" + (mode === "line" ? " active" : ""), "逐句学习");
    line.id = "kc-mode-line";
    line.type = "button";
    line.addEventListener("click", () => {
      mode = "line";
      renderMode();
      renderLine();
    });
    const full = el("button", "kc-mode-btn" + (mode === "full" ? " active" : ""), "完整对话");
    full.id = "kc-mode-full";
    full.type = "button";
    full.addEventListener("click", () => {
      mode = "full";
      renderMode();
      renderFull();
    });
    wrap.append(line, full);
    document.getElementById("kc-line-view").hidden = mode !== "line";
    document.getElementById("kc-full-view").hidden = mode !== "full";
  }

  function renderLine() {
    const box = document.getElementById("kc-line-view");
    if (!box || !activeTopic) return;
    const line = activeTopic.dialogue[index];
    const progress = getTopicProgress(activeTopic.id);
    const key = `l${index}`;
    const learned = progress.learned.includes(key);
    const favorite = progress.favorites.includes(key);
    box.replaceChildren();
    box.append(
      el("div", "kc-line-count", `第 ${index + 1} / ${activeTopic.dialogue.length} 句`),
    );
    const bubble = el("div", "kc-line-bubble");
    const role = el("div", "kc-role", getSpeakerLabel(activeTopic, line.speaker));
    const en = el("div", "kc-line-en", line.en);
    const cn = el("div", "kc-line-cn", line.cn);
    bubble.append(role, en, cn);
    box.appendChild(bubble);

    const speakBox = el("div", "kc-speak-box");
    const play = el("button", "kc-line-btn primary", "🔊 播放这句");
    play.id = "kc-play-line";
    play.type = "button";
    const target = conversationLineTarget(activeTopic.id, index + 1, line.en);
    play.addEventListener("click", () => speakOnce(line.en, target));
    const repeat = el("button", "kc-line-btn", "🔁 再听一次");
    repeat.id = "kc-repeat-line";
    repeat.type = "button";
    repeat.addEventListener("click", () => speakOnce(line.en, target));
    speakBox.append(play, repeat);
    box.appendChild(speakBox);

    const statusBox = el("div", "kc-speak-status");
    statusBox.id = "kc-speak-status-line";
    box.appendChild(statusBox);

    const nav = el("div", "kc-line-nav");
    const prev = el("button", "kc-nav-btn", "← 上一句");
    prev.id = "kc-prev-line";
    prev.type = "button";
    prev.disabled = index === 0;
    prev.addEventListener("click", () => {
      if (index > 0) {
        // 快速切句时先停旧音频，避免上一句 MP3/TTS 延迟播放或重叠。
        stopPlayAll();
        index--;
        renderLine();
        renderFull();
      }
    });
    const next = el("button", "kc-nav-btn", "下一句 →");
    next.id = "kc-next-line";
    next.type = "button";
    next.disabled = index === activeTopic.dialogue.length - 1;
    next.addEventListener("click", () => {
      if (index < activeTopic.dialogue.length - 1) {
        stopPlayAll();
        index++;
        renderLine();
        renderFull();
      }
    });
    nav.append(prev, next);
    box.appendChild(nav);

    const marks = el("div", "kc-marks");
    const star = el("button", "kc-mark-btn" + (favorite ? " marked" : ""), favorite ? "⭐ 已收藏" : "☆ 收藏这句");
    star.id = "kc-fav-line";
    star.type = "button";
    star.addEventListener("click", () => {
      toggleConversationMark(activeTopic.id, key, "favorites");
      renderLine();
      status(favorite ? "已取消收藏" : "已收藏这句");
    });
    const learnedBtn = el("button", "kc-mark-btn" + (learned ? " marked" : ""), learned ? "✅ 已学会" : "✓ 标记已学");
    learnedBtn.id = "kc-learn-line";
    learnedBtn.type = "button";
    learnedBtn.addEventListener("click", () => {
      toggleConversationMark(activeTopic.id, key, "learned");
      renderLine();
      renderTopicList();
      status(learned ? "已取消已学标记" : "真棒，又学会一句！");
    });
    marks.append(star, learnedBtn);
    box.appendChild(marks);
  }

  function renderFull() {
    const box = document.getElementById("kc-full-view");
    if (!box || !activeTopic) return;
    box.replaceChildren();
    box.appendChild(
      el("div", "kc-full-tip", "完整对话：点每句旁边的 🔊 可以单独听，也可以播放整段。"),
    );
    const statusBox = el("div", "kc-speak-status");
    statusBox.id = "kc-speak-status-full";
    box.appendChild(statusBox);
    activeTopic.dialogue.forEach((line, lineIndex) => {
      const row = el("div", "kc-full-row" + (lineIndex === index ? " current" : ""));
      row.dataset.index = String(lineIndex);
      const bubble = el("div", "kc-full-bubble");
      bubble.append(
        el("div", "kc-role", getSpeakerLabel(activeTopic, line.speaker)),
        el("div", "kc-line-en", line.en),
        el("div", "kc-line-cn", line.cn),
      );
      const play = el("button", "kc-full-play", "🔊");
      play.type = "button";
      play.setAttribute("aria-label", `播放第 ${lineIndex + 1} 句`);
      play.addEventListener("click", () => {
        index = lineIndex;
        speakOnce(line.en, conversationLineTarget(activeTopic.id, lineIndex + 1, line.en));
        renderFull();
      });
      row.append(bubble, play);
      box.appendChild(row);
    });

    const all = el("button", "kc-line-btn primary", "▶️ 播放完整对话");
    all.id = "kc-play-all";
    all.type = "button";
    all.dataset.playing = "false";
    all.addEventListener("click", () => {
      if (all.dataset.playing === "true") {
        stopPlayAll();
        speakStatus("已停止播放");
        return;
      }
      playAll();
    });
    box.appendChild(all);
    const stop = el("button", "kc-line-btn", "⏹ 停止播放");
    stop.type = "button";
    stop.addEventListener("click", () => {
      stopPlayAll();
      speakStatus("已停止播放");
    });
    box.appendChild(stop);
  }

  function playAll() {
    if (!activeTopic) return;
    stopPlayAll();
    const token = playAllToken;
    const button = document.getElementById("kc-play-all");
    if (button) {
      button.textContent = "⏸ 正在播放";
      button.dataset.playing = "true";
    }
    speakStatus("🎧 正在播放完整对话…");
    let cursor = 0;
    const step = () => {
      if (token !== playAllToken || !activeTopic) return;
      if (cursor >= activeTopic.dialogue.length) {
        stopPlayAll();
        speakStatus("完整对话播放完成，真棒！");
        status("完整对话播放完成");
        return;
      }
      const line = activeTopic.dialogue[cursor];
      index = cursor;
      renderLine();
      renderFull();
      const nextButton = document.getElementById("kc-play-all");
      if (nextButton) {
        nextButton.textContent = "⏸ 正在播放";
        nextButton.dataset.playing = "true";
      }
      let advanced = false;
      const advance = () => {
        if (advanced || token !== playAllToken) return;
        advanced = true;
        cursor++;
        playAllTimer = setTimeout(step, 160);
      };
      const lineTarget = conversationLineTarget(activeTopic.id, cursor + 1, line.en);
      const route = typeof speakLine === "function"
        ? speakLine(
            lineTarget,
            advance,
            () => {
              stopPlayAll();
              speakStatus(
                "音频暂时无法播放，完整对话播放已停止。可以让家长帮忙读，或换用系统自带浏览器再试。",
                "warn",
              );
              status("当前设备不支持英文朗读");
            },
            (routeStatus) => {
              if (routeStatus === "tts-fallback") {
                speakStatus("MP3 暂不可用，已切换为本机语音朗读…", "warn");
              }
            },
          )
        : speak(line.en, advance);
      if (route === false) {
        stopPlayAll();
        speakStatus(
          "这台设备暂时不能朗读英文，完整对话播放已停止。可以让家长帮忙读。",
          "warn",
        );
        status("当前设备不支持英文朗读");
        return;
      }
      // MP3 路径由 onended 精确推进，不启用按词数估算的兜底计时器，
      // 避免两句音频重叠或跳句；TTS 路径保留原有兜底计时器。
      if (route !== "mp3") {
        const words = line.en.split(/\s+/).filter(Boolean).length;
        playAllTimer = setTimeout(advance, Math.max(1400, words * 320));
      }
    };
    step();
  }

  function renderKeyExpressions() {
    const box = document.getElementById("kc-key");
    if (!box || !activeTopic) return;
    box.replaceChildren();
    box.appendChild(el("h4", "kc-key-title", "🌟 重点句，多练几遍"));
    const progress = getTopicProgress(activeTopic.id);
    activeTopic.keyExpressions.forEach((expression, keyIndex) => {
      const key = `k${keyIndex}`;
      const row = el("div", "kc-key-row");
      const copy = el("div", "kc-key-copy");
      copy.append(el("div", "kc-key-en", expression.en), el("div", "kc-key-cn", expression.cn));
      if (expression.tip) copy.appendChild(el("div", "kc-key-tip", `小贴士：${expression.tip}`));
      const actions = el("div", "kc-key-actions");
      const play = el("button", "kc-key-btn", "🔊");
      play.type = "button";
      play.setAttribute("aria-label", `播放 ${expression.en}`);
      play.addEventListener("click", () => speakOnce(expression.en));
      const favorite = el(
        "button",
        "kc-key-btn" + (progress.favorites.includes(key) ? " marked" : ""),
        progress.favorites.includes(key) ? "⭐" : "☆",
      );
      favorite.type = "button";
      favorite.setAttribute("aria-label", "收藏重点句");
      favorite.addEventListener("click", () => {
        toggleConversationMark(activeTopic.id, key, "favorites");
        renderKeyExpressions();
      });
      const learned = el(
        "button",
        "kc-key-btn" + (progress.learned.includes(key) ? " marked" : ""),
        progress.learned.includes(key) ? "✅" : "✓",
      );
      learned.type = "button";
      learned.setAttribute("aria-label", "标记重点句已学");
      learned.addEventListener("click", () => {
        toggleConversationMark(activeTopic.id, key, "learned");
        renderKeyExpressions();
      });
      actions.append(play, favorite, learned);
      row.append(copy, actions);
      box.appendChild(row);
    });
  }

  function renderFinish() {
    const box = document.getElementById("kc-finish");
    if (!box || !activeTopic) return;
    box.replaceChildren();
    const progress = getTopicProgress(activeTopic.id);
    if (!progress.done) {
      const button = el("button", "kc-finish-btn", "🎉 完成这个情景");
      button.id = "kc-finish-btn";
      button.type = "button";
      button.addEventListener("click", () => {
        completeConversation(activeTopic.id);
        renderFinish();
        renderTopicList();
        status(`${activeTopic.titleZh} 已完成`);
      });
      box.appendChild(button);
      return;
    }
    const card = el("div", "kc-finish-card");
    card.append(
      el("div", "kc-finish-title", "🏆 情景完成！"),
      el("div", "kc-finish-score", `已学 ${progress.learned.length} 句 · 收藏 ${progress.favorites.length} 句`),
      el("div", "kc-finish-stars", "⭐⭐⭐"),
    );
    const back = el("button", "kc-back-finish", "返回情景列表");
    back.type = "button";
    back.id = "kc-back-finish";
    back.addEventListener("click", showHome);
    card.appendChild(back);
    box.appendChild(card);
  }

  function setup() {
    document.getElementById("kc-back")?.addEventListener("click", showHome);
    loadConversations().then((loaded) => {
      data = loaded;
      if (!document.getElementById("pg-kids-fun")?.hidden) render();
    });
  }

  function render() {
    if (!data) return;
    if (activeTopic) return;
    showHome();
  }

  // 供上层在离开玩中学页面时调用：立即停止完整对话的后台朗读。
  // stopPlayAll 已包含：token 失效、清计时器、speechSynthesis.cancel、按钮复位。
  function stopAll() {
    stopPlayAll();
  }

  return { setup, render, showHome, stopAll };
}
