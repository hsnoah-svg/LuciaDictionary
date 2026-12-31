// ---------------------------------------------------------------------------
// 地道英语口语屋 · 自然拼读课程控制器（阶段3 第二批）
// A–L 十二个独立字母课：p01–p03 逐字渲染已验收内容（不改写），
// p04–p12 由原合并课拆分，同样按八大环节渲染，一字母一课、独立进度。
// 真实交互：字母名称/字母音/例词/拼读四类发音严格分离、听音辨音与选择题作答、
// 对错反馈、完成奖励、进度本地保存。
// ---------------------------------------------------------------------------

import {
  BATCH_LESSON_IDS,
  completeLesson,
  getLessonList,
  isLessonDone,
  loadKidsPhonics,
} from "../kids-phonics.js";
import {
  letterNameTargets,
  letterSoundTargets,
  phonemeAudioState,
  phonicsStepTarget,
  phonicsWordTarget,
  readalongTargetsFromPrompt,
} from "../learning-audio.js";

const SPEAK_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"></path><path d="M15.5 8.5a5 5 0 0 1 0 7"></path></svg>';
const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m5 12 4 4L19 6"></path></svg>';
const STAR_SVG =
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.8 6 20.6l1.4-6.8L2.3 9.1l6.9-.8z"></path></svg>';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// 按钮只接受已解析的发音目标，不接受裸 IPA 字符串或课程编号。
// data-speak-target / data-audio-kind / data-ipa / data-audio-state 供自动化与真机
// 检查真实音频资源映射，而不是只检查界面上的音标文字。
function speakButton(speakTarget, target, label) {
  const targets = (Array.isArray(target) ? target : [target]).filter(Boolean);
  const btn = el("button", "ph-speak", `🔊 ${label || "听发音"}`);
  btn.type = "button";
  const aria = targets.length
    ? targets.map((t) => t.ariaLabel || `朗读 ${t.ttsText}`).join("；")
    : "暂无发音";
  btn.setAttribute("aria-label", aria);
  btn.dataset.speakTarget = targets.map((t) => t.key || t.ttsText).join("|");
  btn.dataset.audioKind = targets.map((t) => t.kind || "").join("|");
  btn.dataset.ipa = targets.map((t) => t.ipa || "").join("|");
  const pending = targets.some(
    (t) => t.kind === "letterSound" && phonemeAudioState(t.key) === "pending",
  );
  btn.dataset.audioState = pending ? "pending" : "ready";
  if (pending) {
    btn.classList.add("is-pending");
    btn.title = "该字母音的独立音素录音待人工听音确认，暂不播放";
  }
  btn.addEventListener("click", () => {
    if (!targets.length) return;
    speakTarget(targets.length === 1 ? targets[0] : targets);
    btn.classList.add("speaking");
    setTimeout(() => btn.classList.remove("speaking"), 700);
  });
  return btn;
}

export function createKidsPhonicsController({ announce, speak, speakTarget, stopSpeech }) {
  const emitTarget = (target) => {
    if (typeof speakTarget === "function") speakTarget(target);
    else if (Array.isArray(target)) {
      target
        .filter((t) => t?.ttsText && !(t.kind === "letterSound" && phonemeAudioState(t.key) === "pending"))
        .forEach((t, i) => setTimeout(() => speak?.(t.ttsText), i * 900));
    } else if (target?.ttsText) speak?.(target.ttsText);
  };
  let data = null;
  let activeLesson = null;
  // idle | loading | ready | partial | error
  let loadState = "idle";
  let loadPromise = null;
  // 当前课的答题状态：{ [questionKey]: {answered, correct, choice} }
  let answers = {};

  function status(message) {
    announce?.(message);
  }

  function renderProgress() {
    const wrap = document.getElementById("ph-progress");
    if (!wrap) return;
    const done = BATCH_LESSON_IDS.filter((id) => isLessonDone(id)).length;
    wrap.replaceChildren();
    const title = el("div", "ph-progress-title", "🌟 我的学习进度");
    const bar = el("div", "ph-progress-bar");
    const fill = el("div", "ph-progress-fill");
    fill.style.width = `${(done / BATCH_LESSON_IDS.length) * 100}%`;
    bar.appendChild(fill);
    const text = el("div", "ph-progress-text", `已完成 ${done} / ${BATCH_LESSON_IDS.length} 课`);
    wrap.append(title, bar, text);
  }

  function renderCourseList() {
    const list = document.getElementById("ph-course-list");
    if (!list || !data) return;
    list.replaceChildren();
    const items = getLessonList(data.lessons);
    for (const item of items) {
      const card = el("button", "ph-course-card" + (item.done ? " done" : ""));
      card.type = "button";
      card.dataset.lesson = item.id;
      card.dataset.letter = item.letter;
      const badgeText = item.letter || item.id;
      const badge = el(
        "span",
        "ph-course-letter" + (badgeText.length > 2 ? " is-wide" : ""),
        badgeText,
      );
      const body = el("span", "ph-course-body");
      const name = el("span", "ph-course-name", item.titleZh || item.title);
      const state = el(
        "span",
        "ph-course-state" + (item.done ? " finished" : ""),
        item.done ? "✅ 已完成" : "⬜ 未完成",
      );
      body.append(name, state);
      const arrow = el("span", "ph-course-arrow", "›");
      card.append(badge, body, arrow);
      card.addEventListener("click", () => openLesson(item.id));
      list.appendChild(card);
    }
    // 只拿到部分课程（例如仍命中了旧缓存）时，不静默留在半截列表：给出重试入口。
    if (loadState === "partial") {
      const notice = el("div", "ph-load-notice");
      notice.appendChild(el("span", "", "还有课程没有加载出来。"));
      const retry = el("button", "ph-retry", "重新加载课程");
      retry.type = "button";
      retry.addEventListener("click", () => requestData(true));
      notice.appendChild(retry);
      list.appendChild(notice);
    }
  }

  // 数据未就绪时的占位：加载中或加载失败（带重试按钮），避免出现整页空白。
  function renderLoadPlaceholder() {
    const home = document.getElementById("ph-home");
    const detail = document.getElementById("ph-detail");
    if (home) home.hidden = false;
    if (detail) detail.hidden = true;
    const progress = document.getElementById("ph-progress");
    if (progress) {
      progress.replaceChildren(
        el("div", "ph-progress-title", "🌟 我的学习进度"),
        el(
          "div",
          "ph-progress-text",
          loadState === "error" ? "课程暂时没有加载出来" : "正在准备课程…",
        ),
      );
    }
    const list = document.getElementById("ph-course-list");
    if (!list) return;
    list.replaceChildren();
    const box = el("div", "ph-load-state");
    if (loadState === "error") {
      box.appendChild(
        el("div", "ph-load-text", "课程加载失败，请检查网络后再试一次。"),
      );
      const retry = el("button", "ph-retry", "重新加载课程");
      retry.type = "button";
      retry.addEventListener("click", () => requestData(true));
      box.appendChild(retry);
    } else {
      box.appendChild(el("div", "ph-load-text", "课程加载中…"));
    }
    list.appendChild(box);
  }

  function requestData(reload = false) {
    if (loadPromise) return loadPromise;
    loadState = "loading";
    if (!document.getElementById("pg-phonics")?.hidden) render();
    loadPromise = loadKidsPhonics({ reload })
      .then((d) => {
        if (d && Array.isArray(d.lessons) && d.lessons.length) {
          data = d;
          loadState =
            d.lessons.length === BATCH_LESSON_IDS.length ? "ready" : "partial";
        } else {
          loadState = "error";
        }
      })
      .catch(() => {
        loadState = "error";
      })
      .then(() => {
        loadPromise = null;
        if (!document.getElementById("pg-phonics")?.hidden) render();
      });
    return loadPromise;
  }

  function showHome() {
    stopSpeech?.();
    activeLesson = null;
    document.getElementById("ph-home").hidden = false;
    document.getElementById("ph-detail").hidden = true;
    renderProgress();
    renderCourseList();
  }

  function openLesson(id) {
    const lesson = data?.lessons?.find((l) => l.id === id);
    if (!lesson) return;
    stopSpeech?.();
    activeLesson = lesson;
    answers = {};
    document.getElementById("ph-home").hidden = true;
    document.getElementById("ph-detail").hidden = false;
    const head = document.getElementById("ph-detail-head");
    head.replaceChildren();
    const doneTag = isLessonDone(id)
      ? el("span", "ph-done-tag", "✅ 已完成")
      : el("span", "ph-new-tag", "新");
    const title = el("h3", "ph-detail-title");
    title.append(document.createTextNode(lesson.titleZh || lesson.title), doneTag);
    head.appendChild(title);
    renderStages(lesson);
    document.getElementById("ph-finish").replaceChildren();
    document.getElementById("ph-detail").scrollIntoView({ behavior: "smooth" });
  }

  function section(num, title, icon) {
    const box = el("section", "ph-stage");
    const h = el("h4", "ph-stage-title");
    h.append(
      el("span", "ph-stage-num", String(num)),
      el("span", "ph-stage-icon", icon || ""),
      document.createTextNode(title),
    );
    box.appendChild(h);
    return box;
  }

  // 判断一道 practice/listening 题是否可作答（有 options 与 answer）
  function isChoiceQuestion(q) {
    return q && Array.isArray(q.options) && q.options.length && q.answer !== undefined;
  }

  function answerKey(scope, index) {
    return `${scope}-${index}`;
  }

  function renderQuestion(q, scope, index, speak) {
    const box = el("div", "ph-question");
    box.appendChild(el("div", "ph-q-prompt", q.prompt || "选出正确答案"));
    if (q.type) box.appendChild(el("div", "ph-q-type", q.type));

    const key = answerKey(scope, index);
    const saved = answers[key];
    const opts = el("div", "ph-options");

    // 软硬分类题：answer 是按组分类的对象 => 渲染成两个分组，每组多选
    const isGrouping =
      q.answer && typeof q.answer === "object" && !Array.isArray(q.answer);

    if (isGrouping) {
      const groups = Object.keys(q.answer);
      const chosen = saved?.chosen || {};
      for (const group of groups) {
        const g = el("div", "ph-group");
        g.appendChild(el("div", "ph-group-title", group));
        const row = el("div", "ph-options");
        // 把所有选项打散到两组，每组内可多选
        for (const opt of q.options) {
          const b = el("button", "ph-option");
          b.type = "button";
          b.textContent = opt;
          const selected = Array.isArray(chosen[group]) && chosen[group].includes(opt);
          b.classList.toggle("selected", selected);
          b.addEventListener("click", () => {
            if (saved?.locked) return;
            const cur = answers[key] || { chosen: {}, locked: false };
            const arr = cur.chosen[group] ? [...cur.chosen[group]] : [];
            const i = arr.indexOf(opt);
            if (i >= 0) arr.splice(i, 1);
            else arr.push(opt);
            cur.chosen[group] = arr;
            answers[key] = cur;
            b.classList.toggle("selected", arr.includes(opt));
          });
          row.appendChild(b);
        }
        g.appendChild(row);
        opts.appendChild(g);
      }
      box.appendChild(opts);
      const check = el("button", "ph-check", "检查答案");
      check.type = "button";
      const feedback = el("div", "ph-feedback");
      if (saved?.locked) {
        showGroupFeedback(feedback, q, saved);
        check.disabled = true;
      }
      check.addEventListener("click", () => {
        const cur = answers[key] || { chosen: {}, locked: false };
        if (cur.locked) return;
        cur.locked = true;
        answers[key] = cur;
        const ok = groups.every(
          (g) =>
            JSON.stringify([...(cur.chosen[g] || [])].sort()) ===
            JSON.stringify([...q.answer[g]].sort()),
        );
        cur.correct = ok;
        check.disabled = true;
        showGroupFeedback(feedback, q, cur);
        afterAnswer(ok);
      });
      box.append(check, feedback);
      return box;
    }

    // 普通单选题：answer 是字符串或字符串数组
    const correctSet = Array.isArray(q.answer) ? q.answer : [q.answer];
    for (const opt of q.options) {
      const b = el("button", "ph-option");
      b.type = "button";
      b.textContent = opt;
      const selected = saved?.choice === opt;
      b.classList.toggle("selected", selected);
      if (saved?.locked) {
        if (correctSet.includes(opt)) b.classList.add("right");
        else if (selected) b.classList.add("wrong");
        b.disabled = true;
      }
      b.addEventListener("click", () => {
        if (saved?.locked) return;
        const cur = answers[key] || { choice: null, locked: false };
        cur.choice = opt;
        answers[key] = cur;
        opts.querySelectorAll(".ph-option").forEach((x) => x.classList.remove("selected"));
        b.classList.add("selected");
      });
      opts.appendChild(b);
    }
    box.appendChild(opts);

    const check = el("button", "ph-check", "检查答案");
    check.type = "button";
    const feedback = el("div", "ph-feedback");
    if (saved?.locked) {
      showSingleFeedback(feedback, q, saved, correctSet);
      check.disabled = true;
    }
    check.addEventListener("click", () => {
      const cur = answers[key] || { choice: null, locked: false };
      if (cur.locked || !cur.choice) {
        if (!cur.choice) status("先选一个答案再检查哦");
        return;
      }
      cur.locked = true;
      cur.correct = correctSet.includes(cur.choice);
      answers[key] = cur;
      check.disabled = true;
      opts.querySelectorAll(".ph-option").forEach((x) => {
        x.disabled = true;
        if (correctSet.includes(x.textContent)) x.classList.add("right");
        else if (x.textContent === cur.choice) x.classList.add("wrong");
      });
      showSingleFeedback(feedback, q, cur, correctSet);
      afterAnswer(cur.correct);
    });
    box.append(check, feedback);
    return box;
  }

  function showSingleFeedback(feedback, q, cur, correctSet) {
    feedback.replaceChildren();
    feedback.className = "ph-feedback " + (cur.correct ? "ok" : "retry");
    if (cur.correct) {
      feedback.textContent = `🎉 答对啦！${q.explainRight || q.explain || ""}`;
      status("答对了，真棒！");
    } else {
      feedback.textContent = `💡 再想想～ 正确答案是 ${correctSet.join("、")}。${q.explainWrong || q.explain || ""}`;
    }
  }

  function showGroupFeedback(feedback, q, cur) {
    feedback.replaceChildren();
    feedback.className = "ph-feedback " + (cur.correct ? "ok" : "retry");
    if (cur.correct) {
      feedback.textContent = `🎉 分类全对！${q.explain || ""}`;
      status("答对了，真棒！");
    } else {
      const right = Object.entries(q.answer)
        .map(([g, arr]) => `${g}：${arr.join("、")}`)
        .join("；");
      feedback.textContent = `💡 再想想～ 正确分类是 ${right}。${q.explain || ""}`;
    }
  }

  function afterAnswer() {
    maybeFinish();
  }

  function allQuestions() {
    if (!activeLesson) return [];
    const qs = [];
    const listening = activeLesson.listening;
    if (isChoiceQuestion(listening)) qs.push({ q: listening, scope: "listening", index: 0 });
    (activeLesson.practice || []).forEach((q, i) => {
      if (isChoiceQuestion(q)) qs.push({ q, scope: "practice", index: i });
    });
    return qs;
  }

  function maybeFinish() {
    const all = allQuestions();
    const answered = all.filter((x) => answers[answerKey(x.scope, x.index)]?.locked);
    if (answered.length < all.length) return;
    const correct = answered.filter(
      (x) => answers[answerKey(x.scope, x.index)]?.correct,
    ).length;
    // 完成课程：保存进度 + 星星奖励
    completeLesson(activeLesson.id, { correct, total: all.length });
    const finish = document.getElementById("ph-finish");
    if (!finish) return;
    finish.replaceChildren();
    const card = el("div", "ph-finish-card");
    const stars = el("div", "ph-finish-stars", "⭐ ⭐ ⭐");
    const title = el("div", "ph-finish-title", "太棒了，课程完成！");
    const score = el("div", "ph-finish-score", `答对 ${correct} / ${all.length} 题`);
    const badge = el("div", "ph-finish-badge", `🏅 ${activeLesson.reward?.badge || "字母小达人"}`);
    const again = el("button", "ph-finish-again", "再学一遍");
    again.type = "button";
    again.addEventListener("click", () => openLesson(activeLesson.id));
    const back = el("button", "ph-finish-back", "返回课程列表");
    back.type = "button";
    back.addEventListener("click", showHome);
    card.append(stars, title, score, badge, again, back);
    finish.appendChild(card);
    status("课程完成，获得星星奖励！");
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    // 若列表仍是旧状态，刷新进度（返回时 showHome 会重渲染）
  }

  function renderStages(lesson) {
    const wrap = document.getElementById("ph-stages");
    if (!wrap) return;
    wrap.replaceChildren();
    const stages = [];
    const add = (num, title, icon, build) => {
      const box = section(num, title, icon);
      build(box);
      stages.push(box);
    };

    // 1. 学习目标
    add(1, "学习目标", "🎯", (box) => {
      const ul = el("ul", "ph-list");
      for (const t of lesson.objectives || []) ul.appendChild(el("li", "", t));
      box.appendChild(ul);
    });

    // 2. 术语区分
    add(2, "名称、发音与音素", "📖", (box) => {
      const ul = el("ul", "ph-list");
      for (const t of lesson.terminology || []) ul.appendChild(el("li", "", t));
      box.appendChild(ul);
      if (lesson.id === "p03" && lesson.hardAndSoft) {
        const note = el("div", "ph-notice", "ℹ️ 这是字母 c 的发音规律，不是 sh / ch / th 那样的辅音字母组合。");
        box.appendChild(note);
      }
    });

    // 3. 发音指导
    add(3, "发音指导", "🗣️", (box) => {
      const g = lesson.pronunciationGuide || {};
      const labels = {
        letterName: "字母名称",
        letterSound: "字母发音",
        hardSound: "硬音",
        softSound: "软音",
        mouthTip: "口型小提示",
        compare: "对比练一练",
        rule: "发音规则",
        accentNote: "发音说明",
      };
      const dl = el("div", "ph-guide");
      for (const [key, label] of Object.entries(labels)) {
        if (g[key]) {
          const row = el("div", "ph-guide-row");
          row.append(el("span", "ph-guide-label", label), el("span", "ph-guide-text", g[key]));
          dl.appendChild(row);
        }
      }
      box.appendChild(dl);
      // 一字母一课：恰好两个独立教学功能——「听字母名称」与「听字母音」。
      // 字母名称只读单个字母名；字母音只指向独立音素录音，绝不播放例词或字母名。
      const nameTargets = letterNameTargets(lesson.id);
      const soundTargets = letterSoundTargets(lesson.id);
      if (nameTargets.length || soundTargets.length) {
        const row = el("div", "ph-guide-speak");
        for (const t of nameTargets) {
          row.appendChild(
            speakButton(emitTarget, t, `听字母名称 ${t.letter} ${t.ipa}`),
          );
        }
        for (const t of soundTargets) {
          row.appendChild(speakButton(emitTarget, t, `听字母音 ${t.ipa}`));
        }
        box.appendChild(row);
        if (soundTargets.some((t) => phonemeAudioState(t.key) === "pending")) {
          box.appendChild(
            el(
              "div",
              "ph-phoneme-note",
              "ℹ️ 纯音素需要人工听音确认的独立录音，暂时不播放；不会用 ball、dog、jam 等例词或字母名称代替。",
            ),
          );
        }
      }
    });

    // 4. 例词（全部发音按钮，展示音素/拼写拆分）
    add(4, "例词", "🍎", (box) => {
      for (const ex of lesson.examples || []) {
        const card = el("div", "ph-example");
        const top = el("div", "ph-example-top");
        top.append(
          el("span", "ph-example-word", ex.word),
          el("span", "ph-example-ph", ex.phonetic || ""),
          el("span", "ph-example-cn", ex.cn || ""),
          speakButton(
            emitTarget,
            phonicsWordTarget(ex.word, lesson.id, ex.word.toLowerCase()),
            "听单词",
          ),
        );
        card.appendChild(top);
        if (ex.spellingLetters?.length) {
          const sp = el("div", "ph-split");
          sp.append(
            el("span", "ph-split-label", "字母拼写"),
            el("span", "ph-split-val", ex.spellingLetters.join(" - ")),
          );
          card.appendChild(sp);
        }
        if (ex.phonemes?.length) {
          const ph = el("div", "ph-split phonemes");
          ph.append(
            el("span", "ph-split-label", "音素"),
            el("span", "ph-split-val", ex.phonemes.join(" + ")),
          );
          card.appendChild(ph);
        }
        if (ex.note) card.appendChild(el("div", "ph-example-note", ex.note));
        box.appendChild(card);
      }
    });

    // 5. 拼读过程（C 课硬音/软音规则 + 例词）
    add(5, "拼读过程", "🧩", (box) => {
      if (lesson.hardAndSoft) {
        const hs = lesson.hardAndSoft;
        box.appendChild(el("div", "ph-hs-intro", "c 的两种发音："));
        for (const [kind, label] of [["hard", "硬音 /k/"], ["soft", "软音 /s/"]]) {
          const part = hs[kind];
          if (!part) continue;
          const g = el("div", "ph-hs-group " + kind);
          g.appendChild(el("div", "ph-hs-title", `${label}　${part.rule || ""}`));
          const chips = el("div", "ph-hs-chips");
          for (const ex of part.examples || []) {
            const chip = el("button", "ph-hs-chip");
            chip.type = "button";
            chip.textContent = `${ex.word} ${ex.phonetic || ""} ${ex.cn || ""}`;
            chip.setAttribute("aria-label", `朗读 ${ex.word}`);
            chip.addEventListener("click", () =>
              emitTarget(
                phonicsWordTarget(ex.word, lesson.id, ex.word.toLowerCase()),
              ),
            );
            chips.appendChild(chip);
          }
          g.appendChild(chips);
          box.appendChild(g);
        }
        if (hs.scope) box.appendChild(el("div", "ph-example-note", hs.scope));
      }
      const b = lesson.blending || {};
      if (b.concept) box.appendChild(el("div", "ph-blend-concept", b.concept));
      for (const step of b.steps || []) {
        const row = el("div", "ph-blend-step");
        row.append(
          el("span", "ph-blend-letters", step.letters),
          el("span", "ph-blend-arrow", "→"),
          speakButton(emitTarget, phonicsStepTarget(step, lesson.id), "读"),
          el("span", "ph-blend-sound", step.sound),
        );
        if (step.action) row.appendChild(el("div", "ph-blend-action", step.action));
        box.appendChild(row);
      }
    });

    // 6. 听音辨音（先播放再作答）
    add(6, "听音辨音", "👂", (box) => {
      const listening = lesson.listening || {};
      if (listening.prompt) box.appendChild(el("div", "ph-q-prompt", listening.prompt));
      if (listening.answer) {
        // 播放答案词的发音，让孩子听到目标音
        const play = speakButton(
          emitTarget,
          phonicsWordTarget(
            listening.answer,
            lesson.id,
            String(listening.answer).toLowerCase(),
          ),
          "播放单词",
        );
        play.classList.add("ph-listen-play");
        box.appendChild(play);
        box.appendChild(el("div", "ph-hint-small", "先点上面的按钮听一听，再选答案。"));
        box.appendChild(renderQuestion(listening, "listening", 0, speak));
      }
    });

    // 7. 互动练习
    add(7, "互动练习", "✏️", (box) => {
      const list = lesson.practice || [];
      if (!list.length) {
        box.appendChild(el("div", "ph-hint-small", "本课练习已完成。"));
        return;
      }
      list.forEach((q, i) => {
        if (isChoiceQuestion(q)) {
          box.appendChild(renderQuestion(q, "practice", i, speak));
        } else {
          // 跟读类：给发音按钮让学生跟读
          const row = el("div", "ph-readalong");
          row.appendChild(el("div", "ph-q-prompt", q.prompt || "跟着读一读"));
          if (q.tip) row.appendChild(el("div", "ph-read-tip", `小贴士：${q.tip}`));
          const targets = readalongTargetsFromPrompt(q.prompt, lesson.id);
          if (targets.length) {
            row.appendChild(speakButton(emitTarget, targets, "跟我读"));
          }
          box.appendChild(row);
        }
      });
    });

    // 8. 课后复习
    add(8, "课后复习", "📝", (box) => {
      const ul = el("ul", "ph-list");
      for (const t of lesson.review || []) ul.appendChild(el("li", "", t));
      box.appendChild(ul);
    });

    stages.forEach((s) => wrap.appendChild(s));
  }

  function setup() {
    document.getElementById("ph-back")?.addEventListener("click", showHome);
    // 初始化即开始加载；数据未就绪时进入拼读页会先显示「加载中」，就绪后再刷新列表。
    requestData();
  }

  function render() {
    if (loadState === "idle") {
      requestData();
      return;
    }
    if (loadState === "loading" || loadState === "error" || !data) {
      renderLoadPlaceholder();
      return;
    }
    if (activeLesson) {
      // 停留在课程详情时保持现状
      return;
    }
    showHome();
  }

  return { setup, render };
}
