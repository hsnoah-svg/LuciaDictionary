import {
  getDueWords,
  recordQuizAnswer,
  WORDBOOK_SAVE_ERROR,
} from "./wordbook.js";
import {
  SPEAKER_SVG,
  createEmptyState,
  quizFeedbackText,
  showCelebration,
} from "./ui.js";
import { shuffle } from "./random.js";

export const QUIZ_SAVE_TIMEOUT_MS = 4000;
// questionId 是稳定的题目标识：每次渲染新题递增，用于隔离旧题的异步保存回调。
export const quizState = {
  current: null,
  score: 0,
  total: 0,
  lastSaveOk: true,
  questionId: 0,
};

export function normalizeQuizWord(word) {
  return String(word ?? "").trim().toLowerCase();
}

export function isQuizAnswerCorrect(word, correctWord) {
  const chosen = normalizeQuizWord(word);
  const expected = normalizeQuizWord(correctWord);
  return Boolean(chosen) && chosen === expected;
}

export function quizScoreText(score, total) {
  return total ? `这次进入测验后答对 ${score} / ${total}` : "开始答题吧";
}

// Pending advance timers must never outlive the page the child is looking at:
// they used to keep rendering questions (and speaking) after navigating away.
let advanceTimer = null;

export function cancelPendingQuiz() {
  clearTimeout(advanceTimer);
  advanceTimer = null;
  quizState.current = null;
}

export function resetQuizSession() {
  cancelPendingQuiz();
  quizState.score = 0;
  quizState.total = 0;
}

function scheduleNextQuestion(render, delayMs) {
  clearTimeout(advanceTimer);
  advanceTimer = setTimeout(render, delayMs);
}

export function getQuizMeaning(entry) {
  return String(entry?.m || "").trim();
}

export function createQuizQuestion(
  wordbook,
  random = Math.random,
  now = Date.now(),
) {
  const wb = (wordbook || []).filter((item) => item?.w);
  if (wb.length < 4) return null;
  const due = getDueWords(wb, now);
  const correct = shuffle(due.length ? due : wb, random)[0];
  const type = !getQuizMeaning(correct) || random() > 0.5 ? "listen" : "read";
  const usedWords = new Set([correct.w]);
  const distractors = [];
  for (const item of shuffle(wb, random)) {
    if (distractors.length >= 3) break;
    if (usedWords.has(item.w)) continue;
    usedWords.add(item.w);
    distractors.push(item);
  }

  const options = shuffle([correct, ...distractors], random);
  return { correct, options, type };
}

export async function persistQuizAnswer(correctWord, isCorrect, options = {}) {
  let timer = null;
  try {
    const saved = await Promise.race([
      recordQuizAnswer(correctWord, isCorrect),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("quiz save timeout")),
          QUIZ_SAVE_TIMEOUT_MS,
        );
      }),
    ]);
    const ok = Boolean(saved);
    quizState.lastSaveOk = ok;
    if (!ok) options.onSaveError?.(WORDBOOK_SAVE_ERROR);
    return ok;
  } catch {
    quizState.lastSaveOk = false;
    options.onSaveError?.(WORDBOOK_SAVE_ERROR);
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// 既有异步契约保留给单元测试与潜在调用方：await 保存完成后再返回判定结果。
// 页面主流程已不再使用它，改用下面的同步 commitQuizAnswer。
export async function handleQuizAnswer(word, correctWord, options = {}) {
  const question = quizState.current;
  const isCorrect = isQuizAnswerCorrect(word, correctWord);
  if (question === quizState.current) {
    quizState.total++;
    if (isCorrect) quizState.score++;
  }
  await persistQuizAnswer(correctWord, isCorrect, options);
  return isCorrect;
}

// BUG-04 核心修复：判定、反馈、计分全部同步完成，保存独立异步进行。
// - 返回 isCorrect（同步），不 await 任何东西；
// - onResult 在本次调用的同一同步栈内触发，携带判定/得分/题数，保证同源同刻；
// - 保存失败/超时/取消只通过 onSaveError 温和提示，不改变判定、得分或反馈；
// - questionId 捕获于点击瞬间，旧题的异步保存回调不得影响新题。
export function commitQuizAnswer(word, correctWord, options = {}) {
  const questionId = quizState.questionId;
  const isCorrect = isQuizAnswerCorrect(word, correctWord);
  quizState.total++;
  if (isCorrect) quizState.score++;
  options.onResult?.(isCorrect, quizState.score, quizState.total);
  void persistQuizAnswer(correctWord, isCorrect, {
    onSaveError: (message) => {
      if (questionId !== quizState.questionId) return;
      options.onSaveError?.(message);
    },
  });
  return isCorrect;
}

export function renderQuiz({ getWordbook, speak }) {
  cancelPendingQuiz();
  const wb = getWordbook().filter((item) => item?.w);
  const container = document.getElementById("quiz-content");
  if (!container) return;

  if (wb.length < 4) {
    container.replaceChildren(
      createEmptyState(
        "生词本至少需要 4 个单词才能开始测验",
        "先在首页收藏一些单词吧",
      ),
    );
    return;
  }

  const question = createQuizQuestion(wb);
  const { correct, options, type } = question;
  const correctMeaning = getQuizMeaning(correct);
  quizState.current = question;
  quizState.questionId += 1;
  const questionId = quizState.questionId;

  const card = document.createElement("div");
  card.className = "quiz-card";
  let speakButton = null;

  const score = document.createElement("div");
  score.className = "quiz-score";
  score.textContent = quizScoreText(quizState.score, quizState.total);
  card.appendChild(score);

  const saveNotice = document.createElement("div");
  saveNotice.className = "quiz-save-notice";
  saveNotice.setAttribute("role", "status");
  saveNotice.hidden = true;
  card.appendChild(saveNotice);

  const prompt = document.createElement("div");
  prompt.className = "quiz-q";
  if (type === "read") {
    const strong = document.createElement("strong");
    strong.textContent = correctMeaning;
    prompt.appendChild(strong);
    prompt.appendChild(document.createTextNode(" 的英文是？"));
    card.appendChild(prompt);
  } else {
    prompt.textContent = "听发音，选出正确的单词";
    card.appendChild(prompt);
    speakButton = document.createElement("button");
    speakButton.className = "btn-action moss quiz-speak";
    speakButton.id = "quiz-speak-btn";
    speakButton.innerHTML = SPEAKER_SVG + "<span>播放发音</span>";
    speakButton.addEventListener("click", () => speak(correct.w));
    card.appendChild(speakButton);
  }

  const feedback = document.createElement("div");
  feedback.className = "quiz-feedback";
  feedback.setAttribute("role", "status");
  feedback.setAttribute("aria-live", "polite");
  feedback.hidden = true;

  const opts = document.createElement("div");
  opts.className = "quiz-opts";
  for (const opt of options) {
    const btn = document.createElement("button");
    btn.className = "quiz-opt";
    btn.dataset.word = opt.w;
    btn.textContent = opt.w;
    btn.addEventListener("click", () => {
      if (opts.dataset.answered) return;
      opts.dataset.answered = "true";
      for (const option of opts.children) option.disabled = true;
      // 按下即同步完成：判定、按钮状态、反馈文案、分数、下一题调度全部在此栈内。
      // 保存独立异步执行，不参与任何反馈路径，因此不会被切题/切页/超时吞掉。
      commitQuizAnswer(btn.dataset.word, correct.w, {
        onResult: (isCorrect, currentScore, currentTotal) => {
          score.textContent = quizScoreText(currentScore, currentTotal);
          feedback.textContent = quizFeedbackText(isCorrect);
          feedback.classList.toggle("is-correct", isCorrect);
          feedback.classList.toggle("is-wrong", !isCorrect);
          feedback.hidden = false;
          if (isCorrect) {
            btn.classList.add("correct");
            showCelebration();
          } else {
            btn.classList.add("wrong");
            opts.querySelectorAll(".quiz-opt").forEach((option) => {
              if (option.dataset.word === correct.w) option.classList.add("correct");
              option.disabled = true;
            });
          }
          scheduleNextQuestion(
            () => renderQuiz({ getWordbook, speak }),
            isCorrect ? 1200 : 1800,
          );
        },
        onSaveError: (message) => {
          // 旧题的保存异常不得显示到新题上。
          if (questionId !== quizState.questionId || !saveNotice.isConnected) return;
          saveNotice.textContent = `⚠️ ${message} 这次答题结果不受影响。`;
          saveNotice.hidden = false;
        },
      });
    });
    opts.appendChild(btn);
  }
  card.appendChild(opts);
  card.appendChild(feedback);

  const skip = document.createElement("button");
  skip.className = "btn-action honey quiz-skip";
  skip.id = "quiz-skip-btn";
  skip.type = "button";
  const skipText = document.createElement("span");
  skipText.textContent = "换一题";
  skip.appendChild(skipText);
  skip.addEventListener("click", () => renderQuiz({ getWordbook, speak }));

  container.replaceChildren(card, skip);
  // Same rule as the mission: audio only after a deliberate tap.
  speakButton?.focus({ preventScroll: true });
}
