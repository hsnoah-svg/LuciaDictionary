// ---------------------------------------------------------------------------
// 地道英语口语屋 · 玩中学页面（阶段3 第三批）
// 一个入口、两个视图：趣味闯关 / 生活情景口语。
// ---------------------------------------------------------------------------

import { createKidsGameController } from "./kids-game-controller.js";
import { createKidsConversationController } from "./kids-conversation-controller.js";

export function createKidsFunController({ announce, speak }) {
  const game = createKidsGameController({ announce, speak });
  const conversation = createKidsConversationController({ announce, speak });
  let view = "game";

  function setView(next) {
    view = next;
    document.getElementById("kf-game-view").hidden = view !== "game";
    document.getElementById("kf-conversation-view").hidden =
      view !== "conversation";
    document.querySelectorAll(".kf-switch-btn").forEach((button) => {
      const active = button.dataset.view === view;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    });
    if (view === "game") game.render();
    else conversation.render();
  }

  function setup() {
    document.querySelectorAll(".kf-switch-btn").forEach((button) => {
      button.addEventListener("click", () => setView(button.dataset.view));
    });
    game.setup();
    conversation.setup();
  }

  function render() {
    setView(view);
  }

  return { setup, render, setView };
}
