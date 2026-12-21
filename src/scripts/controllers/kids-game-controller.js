// ---------------------------------------------------------------------------
// 地道英语口语屋 · 趣味闯关控制器（阶段3 第三批）
// 真实交互：选项点选、听音、检查、正误反馈、下一题、完成奖励、本地进度。
// ---------------------------------------------------------------------------

import {
  completeGameLevel,
  getGameProgress,
  getGameSummary,
  loadGameDataWithFallback,
  starsFor,
} from "../kids-game.js";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createKidsGameController({ announce, speak }) {
  let data = null;
  let activeLevel = null;
  let index = 0;
  let score = 0;
  let attempts = [];
  let locked = false;

  function status(message) {
    announce?.(message);
  }

  function speakOnce(text, button) {
    if (!text) return;
    const ok = speak(text);
    if (ok === false) {
      const tip = document.getElementById("kg-feedback");
      if (tip) {
        tip.className = "kg-feedback warn";
        tip.textContent =
          "这台设备暂时不能朗读英文。可以让家长帮忙读，或换用系统自带浏览器再试。";
      }
      status("当前设备不支持英文朗读");
      return;
    }
    button?.classList.add("speaking");
    setTimeout(() => button?.classList.remove("speaking"), 900);
  }

  function renderProgress() {
    const wrap = document.getElementById("kg-progress");
    if (!wrap) return;
    const summary = getGameSummary();
    wrap.replaceChildren();
    const title = el("div", "kg-progress-title", "🌟 我的闯关星星");
    const bar = el("div", "kg-progress-bar");
    const fill = el("div", "kg-progress-fill");
    fill.style.width = `${(summary.done / summary.total) * 100}%`;
    bar.appendChild(fill);
    const text = el(
      "div",
      "kg-progress-text",
      `已完成 ${summary.done} / ${summary.total} 关 · 共 ${summary.stars} 颗星`,
    );
    wrap.append(title, bar, text);
  }

  function renderLevelList() {
    const list = document.getElementById("kg-level-list");
    if (!list || !data) return;
    list.replaceChildren();
    const progress = getGameProgress();
    for (const level of data.levels) {
      const done = progress[level.id]?.done === true;
      const card = el("button", "kg-level-card" + (done ? " done" : ""));
      card.type = "button";
      card.dataset.level = level.id;
      const badge = el("span", "kg-level-icon", level.icon);
      const body = el("span", "kg-level-body");
      const name = el("span", "kg-level-name", level.title);
      const desc = el("span", "kg-level-desc", level.desc);
      const state = el(
        "span",
        "kg-level-state" + (done ? " finished" : ""),
        done
          ? `✅ 已通关 · ${progress[level.id].score}/${progress[level.id].total} 分`
          : `共 ${level.questions.length} 题 · 等你来闯`,
      );
      body.append(name, desc, state);
      const arrow = el("span", "kg-level-arrow", "›");
      card.append(badge, body, arrow);
      card.addEventListener("click", () => openLevel(level.id));
      list.appendChild(card);
    }
  }

  function showHome() {
    activeLevel = null;
    document.getElementById("kg-home").hidden = false;
    document.getElementById("kg-play").hidden = true;
    renderProgress();
    renderLevelList();
  }

  function openLevel(id) {
    const level = data?.levels.find((item) => item.id === id);
    if (!level) return;
    activeLevel = level;
    index = 0;
    score = 0;
    attempts = [];
    locked = false;
    document.getElementById("kg-home").hidden = true;
    document.getElementById("kg-play").hidden = false;
    const head = document.getElementById("kg-head");
    head.replaceChildren();
    head.append(
      el("h3", "kg-play-title", `${level.icon} ${level.title}`),
      el("div", "kg-play-sub", `第 1 / ${level.questions.length} 题 · 答错也没关系`),
    );
    document.getElementById("kg-feedback").replaceChildren();
    document.getElementById("kg-finish").replaceChildren();
    renderQuestion();
    document.getElementById("kg-play").scrollIntoView({ behavior: "smooth" });
  }

  function renderQuestion() {
    const box = document.getElementById("kg-question");
    if (!box || !activeLevel) return;
    const q = activeLevel.questions[index];
    locked = false;
    box.replaceChildren();
    const top = el("div", "kg-q-top");
    top.append(
      el("span", "kg-q-count", `第 ${index + 1} / ${activeLevel.questions.length} 题`),
      el("span", "kg-q-type", {
        choice: "选一选",
        listen: "听一听",
        match: "字母发音",
        blend: "拼一拼",
      }[q.type] || "选一选"),
    );
    box.appendChild(top);
    box.appendChild(el("div", "kg-q-prompt", q.prompt));

    let selected = null;
    if (q.speakText) {
      const listen = el("button", "kg-listen", "🔊 听一听");
      listen.type = "button";
      listen.addEventListener("click", () => speakOnce(q.speakText, listen));
      box.appendChild(listen);
    }

    const options = el("div", "kg-options");
    const buttons = [];
    q.options.forEach((option, optionIndex) => {
      const button = el("button", "kg-option");
      button.type = "button";
      button.dataset.value = option.value;
      button.append(
        el("span", "kg-option-index", String.fromCharCode(65 + optionIndex)),
        el("span", "kg-option-label", option.label),
      );
      button.addEventListener("click", () => {
        if (locked) return;
        selected = option.value;
        buttons.forEach((btn) => btn.classList.toggle("selected", btn === button));
        status(`已选择 ${option.label}`);
      });
      buttons.push(button);
      options.appendChild(button);
    });
    box.appendChild(options);

    const check = el("button", "kg-check", "检查答案");
    check.type = "button";
    check.className = "kg-check";
    check.addEventListener("click", () => {
      if (locked) return;
      if (selected === null) {
        const feedback = document.getElementById("kg-feedback");
        feedback.className = "kg-feedback warn";
        feedback.textContent = "先选一个答案吧～";
        return;
      }
      locked = true;
      const correct = selected === q.answer;
      attempts.push({ id: q.id, correct });
      if (correct) score++;
      buttons.forEach((button) => {
        button.disabled = true;
        if (button.dataset.value === q.answer) button.classList.add("correct");
      });
      check.disabled = true;
      const feedback = document.getElementById("kg-feedback");
      feedback.className = "kg-feedback " + (correct ? "ok" : "retry");
      feedback.textContent = correct
        ? `🎉 答对啦！${q.success || "你真棒！"}`
        : `别着急，正确答案是「${q.answer}」。${q.hint || "再听一遍试试看。"}`;
      const next = el(
        "button",
        "kg-next",
        index + 1 < activeLevel.questions.length ? "下一题 →" : "看看我的奖励 →",
      );
      next.type = "button";
      next.addEventListener("click", () => {
        if (index + 1 < activeLevel.questions.length) {
          index++;
          document.getElementById("kg-feedback").replaceChildren();
          renderQuestion();
        } else {
          finishLevel();
        }
      });
      box.appendChild(next);
      status(correct ? "答对啦" : `正确答案是 ${q.answer}`);
    });
    box.appendChild(check);
  }

  function finishLevel() {
    const total = activeLevel.questions.length;
    const stars = starsFor(score, total);
    completeGameLevel(activeLevel.id, { score, total });
    const wrap = document.getElementById("kg-finish");
    wrap.replaceChildren();
    const card = el("div", "kg-finish-card");
    card.append(
      el("div", "kg-finish-title", "🏆 闯关成功！"),
      el("div", "kg-finish-score", `得分：${score} / ${total}`),
      el("div", "kg-finish-stars", "⭐".repeat(Math.max(1, stars))),
      el("div", "kg-finish-note", stars === 3 ? "全对啦，你太厉害了！" : "继续加油，再来一次会更棒！"),
    );
    const again = el("button", "kg-again", "再玩一次");
    again.type = "button";
    again.addEventListener("click", () => openLevel(activeLevel.id));
    const back = el("button", "kg-back-finish", "返回关卡列表");
    back.type = "button";
    back.addEventListener("click", showHome);
    card.append(again, back);
    wrap.appendChild(card);
    status(`${activeLevel.title} 完成，得分 ${score} / ${total}`);
  }

  function setup() {
    document.getElementById("kg-back")?.addEventListener("click", showHome);
    loadGameDataWithFallback().then((loaded) => {
      data = loaded;
      if (!document.getElementById("pg-kids-fun")?.hidden) render();
    });
  }

  function render() {
    if (!data) return;
    if (activeLevel) return;
    showHome();
  }

  return { setup, render, showHome };
}
