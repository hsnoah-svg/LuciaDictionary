/* A 批：儿童中文首页 · 学习入口中枢
 *
 * 只做两件事：
 *  1) 把首页上标了 data-goto 的入口按钮接到既有的 navigate() 导航上；
 *  2) 读取真实 localStorage 学习记录，渲染「继续学习」与「我的学习进度」。
 *
 * 不写任何学习数据、不新增音频 / 课程 / 页面、不改教学基准、不重构其它控制器。
 * 无记录时明确显示「还没有学习记录」，绝不虚构进度数字或推荐不存在的入口。
 */
import {
  BATCH_LESSON_IDS,
  KIDS_PHONICS_PROGRESS_KEY,
  PHONICS_LETTER_BADGES,
} from "../kids-phonics.js";
import { WORDBOOK_KEY, readStoredJson } from "../storage.js";
import { STREAK_COUNT_KEY } from "../streak.js";

const LESSON_BADGES = Object.fromEntries(
  BATCH_LESSON_IDS.map((id, index) => [id, PHONICS_LETTER_BADGES[index]]),
);

export function createHomeController({ navigate, setKidsFunView }) {
  // 全部读取都来自项目已有的真实存储键；读失败一律按「无记录」处理。
  function getCompletedLessons() {
    const progress = readStoredJson(KIDS_PHONICS_PROGRESS_KEY, {}) || {};
    return BATCH_LESSON_IDS.filter((id) => progress[id]?.done === true);
  }

  function getWordbookCount() {
    const wordbook = readStoredJson(WORDBOOK_KEY, []);
    return Array.isArray(wordbook) ? wordbook.length : 0;
  }

  function getStreakDays() {
    let raw = null;
    try {
      raw = localStorage.getItem(STREAK_COUNT_KEY);
    } catch {
      return 0;
    }
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  }

  function renderContinue() {
    const title = document.getElementById("he-continue-title");
    const sub = document.getElementById("he-continue-sub");
    if (!title || !sub) return;

    const done = getCompletedLessons();
    const total = BATCH_LESSON_IDS.length;
    const next = BATCH_LESSON_IDS.find((id) => !done.includes(id));
    if (done.length === 0) {
      title.textContent = "还没有学习记录，从自然拼读 Aa 开始吧";
      sub.textContent = "跟着字母一课一课学，听一听、读一读";
    } else if (next) {
      title.textContent = `继续学 · 自然拼读 ${LESSON_BADGES[next]}（第 ${done.length + 1} / ${total} 课）`;
      sub.textContent = `已经学完 ${done.length} 课，接着往下学吧`;
    } else {
      title.textContent = `自然拼读 ${total} 课都学完啦，再练一练`;
      sub.textContent = "可以去高频词、情景口语或单词测验继续玩";
    }
  }

  function renderProgress() {
    const box = document.getElementById("he-progress");
    if (!box) return;
    const done = getCompletedLessons().length;
    const words = getWordbookCount();
    const streak = getStreakDays();
    const items = [
      { label: "自然拼读", value: `${done} / ${BATCH_LESSON_IDS.length} 课` },
      { label: "生词本", value: `${words} 个词` },
      { label: "连续学习", value: streak ? `${streak} 天` : "今天开始" },
    ];
    box.replaceChildren(
      ...items.map((item) => {
        const cell = document.createElement("div");
        cell.className = "he-progress-item";
        const value = document.createElement("strong");
        value.textContent = item.value;
        const label = document.createElement("span");
        label.textContent = item.label;
        cell.append(value, label);
        return cell;
      }),
    );
    box.dataset.state = "ready";
  }

  function render() {
    renderContinue();
    renderProgress();
  }

  function setup() {
    document.querySelectorAll("[data-goto]").forEach((button) => {
      button.addEventListener("click", () => {
        const page = button.dataset.goto;
        if (!page) return;
        // 复用既有导航控制器：切页停止音频 / TTS、各页 render 全部照旧。
        navigate?.(page);
        // 玩中学页内含「趣味闯关 / 情景口语」两个真实子视图，入口可直达。
        if (page === "kids-fun" && button.dataset.sub) {
          setKidsFunView?.(button.dataset.sub);
        }
      });
    });
    // 每次回到首页按真实记录刷新，不缓存、不虚构进度。
    document.getElementById("nav-home")?.addEventListener("click", render);
    document
      .getElementById("brand-home-btn")
      ?.addEventListener("click", render);
    render();
  }

  return { setup, render };
}
