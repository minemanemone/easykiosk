// 음성 질의응답 흐름: 마이크 → STT → /api/assist(LLM) → TTS + 버튼 하이라이트
// 막힘 감지(무응답)도 여기서 처리합니다.

import { listen, speak, stopSpeaking, stopListening, sttSupported } from "./voice.js";

const IDLE_MS = 20_000; // 이 시간 동안 아무것도 누르지 않으면 도움 제안

const $ = (sel) => document.querySelector(sel);

export function initAssistant({ getScreenState, isIdleWatchedScreen }) {
  const micBtn = $("#mic-btn");
  const aiSaid = $("#ai-said");
  const userSaid = $("#user-said");
  const history = []; // { user, assistant } 최근 대화
  let busy = false;
  let listening = false;

  // 음성 인식이 안 되는 브라우저이거나 ?dev 주소이면 글자 입력창을 보여 줍니다.
  const textForm = $("#text-ask");
  if (!sttSupported || new URLSearchParams(location.search).has("dev")) textForm.hidden = false;
  textForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#text-input");
    const q = input.value.trim();
    input.value = "";
    if (q) ask(q);
  });

  micBtn.addEventListener("click", async () => {
    noteInteraction();
    if (listening) return stopListening();
    if (busy) return;
    if (!sttSupported) {
      showAi("이 브라우저는 음성 인식이 안 돼요. Chrome이나 Edge로 열어 주세요.");
      return;
    }
    listening = true;
    setMic("listening", "듣고 있어요", "🔴");
    userSaid.textContent = "";
    showAi("말씀해 주세요…");
    try {
      const text = await listen({ onInterim: (t) => (userSaid.textContent = `“${t}”`) });
      listening = false;
      if (!text) {
        resetMic();
        showAi("잘 못 들었어요. 버튼을 누르고 다시 말씀해 주세요.");
        return;
      }
      await ask(text);
    } catch (err) {
      console.error(err);
      listening = false;
      resetMic();
      showAi("마이크를 사용할 수 없어요. 마이크 권한을 확인해 주세요.");
    }
  });

  async function ask(question, trigger = "voice") {
    busy = true;
    setMic("thinking", "생각 중…", "⏳");
    if (trigger === "voice") userSaid.textContent = `“${question}”`;
    showAi("잠시만요…");
    try {
      const res = await fetch("/api/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, trigger, screenState: getScreenState(), history }),
      });
      const reply = await res.json();
      highlight(reply.highlight ?? []);
      showAi(reply.speech);
      history.push({ user: trigger === "idle" ? "(무응답)" : question, assistant: reply.speech });
      if (history.length > 4) history.shift();
      resetMic();
      busy = false;
      await speak(reply.speech);
    } catch (err) {
      console.error(err);
      resetMic();
      busy = false;
      showAi("연결이 원활하지 않아요. 잠시 후 다시 눌러 주세요.");
    }
  }

  function showAi(text) {
    aiSaid.textContent = text;
  }
  function setMic(cls, label, icon) {
    micBtn.className = `mic ${cls}`;
    micBtn.querySelector(".mic-label").textContent = label;
    micBtn.querySelector(".mic-icon").textContent = icon;
  }
  function resetMic() {
    setMic("", "말로 물어보기", "🎤");
  }

  // ── 막힘 감지: 무응답 ─────────────────────────────
  // TODO(10회차): 오조작 감지 — 짧은 시간에 '취소/이전' 반복, 같은 버튼 연타 등
  let lastInteraction = Date.now();
  let idleOffered = false;
  function noteInteraction() {
    lastInteraction = Date.now();
    idleOffered = false;
  }
  setInterval(() => {
    if (busy || listening || idleOffered || !isIdleWatchedScreen()) return;
    if (window.speechSynthesis?.speaking) return;
    if (Date.now() - lastInteraction > IDLE_MS) {
      idleOffered = true;
      ask("", "idle");
    }
  }, 1000);

  return {
    noteInteraction,
    reset() {
      history.length = 0;
      stopSpeaking();
      userSaid.textContent = "";
      showAi("궁금한 것이 있으면 버튼을 누르고 말씀해 주세요.");
      noteInteraction();
    },
  };
}

// ── 버튼 하이라이트 ─────────────────────────────────
export function clearHighlights() {
  document.querySelectorAll(".ai-highlight").forEach((el) => el.classList.remove("ai-highlight"));
}

export function highlight(ids) {
  clearHighlights();
  let first = null;
  for (const id of ids) {
    const el = [...document.querySelectorAll(`[data-ai-id="${CSS.escape(id)}"]`)].find((e) => e.checkVisibility());
    if (!el) continue;
    el.classList.add("ai-highlight");
    first ??= el;
  }
  first?.scrollIntoView({ behavior: "smooth", block: "center" });
}
