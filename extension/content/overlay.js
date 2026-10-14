// 오버레이 — 키오스크 화면 위에 덮이는 투명한 층.
// 키오스크의 스타일·코드와 섞이지 않도록 Shadow DOM 안에 그립니다.
// 오버레이는 pointer-events: none 이라 터치는 그대로 키오스크로 통과합니다. (🎤·확인 버튼만 예외)
(() => {
  const EK = (globalThis.EK ??= {});
  const HOST_ID = "easykiosk-helper-host";

  const CSS = `
    :host { all: initial; }
    .layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;
      font-family: "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; }

    .bubble { position: fixed; top: 12px; left: 50%; transform: translateX(-50%);
      width: min(640px, calc(100vw - 32px)); box-sizing: border-box;
      background: rgb(17 24 39 / 0.94); color: #f9fafb; border-radius: 18px; padding: 10px 16px;
      box-shadow: 0 8px 24px rgb(0 0 0 / 0.3); transition: opacity 0.2s; }
    .bubble.compact .ai { display: none; }
    .status { font-size: 15px; color: #fcd34d; font-weight: 700; }
    .user { font-size: 15px; color: #9ca3af; margin-top: 2px; }
    .user:empty { display: none; }
    .ai { font-size: 22px; font-weight: 800; line-height: 1.4; margin-top: 4px; }
    .confirm { display: none; gap: 10px; margin-top: 10px; }
    .confirm.show { display: flex; }
    .confirm button { pointer-events: auto; flex: 1; font: inherit; font-size: 20px; font-weight: 800;
      border: 0; border-radius: 14px; padding: 14px; cursor: pointer; }
    .yes { background: #f59e0b; color: #111; }
    .no { background: #374151; color: #f9fafb; }

    .mic { pointer-events: auto; position: fixed; right: 12px; top: 45%;
      width: 76px; height: 76px; border-radius: 50%; border: 0; cursor: pointer;
      background: #f59e0b; color: #111; font: inherit; font-size: 13px; font-weight: 800;
      box-shadow: 0 6px 18px rgb(0 0 0 / 0.3); display: flex; flex-direction: column;
      align-items: center; justify-content: center; line-height: 1.1; }
    .mic span { font-size: 28px; }
    .mic.listening { background: #ef4444; color: #fff; animation: pulse 1s infinite; }

    .hl { position: fixed; box-sizing: border-box; border: 6px solid #2563eb; border-radius: 14px;
      animation: pulse 1.2s ease-in-out infinite; }
    .hl::after { content: "👆 여기"; position: absolute; top: -28px; right: -6px; background: #2563eb; color: #fff;
      font-size: 15px; font-weight: 800; padding: 2px 10px; border-radius: 999px; white-space: nowrap; }
    @keyframes pulse {
      0%, 100% { box-shadow: 0 0 0 0 rgb(37 99 235 / 0.6); }
      50% { box-shadow: 0 0 0 14px rgb(37 99 235 / 0); }
    }
  `;

  const STATUS = {
    wake: "🎙️ 모르실 땐 \"도와줘\"라고 말씀하세요",
    question: "👂 듣고 있어요. 말씀해 주세요",
    confirm: "👂 \"네\" 또는 \"아니요\"로 말씀하시거나 아래 버튼을 눌러 주세요",
    thinking: "⏳ 생각 중이에요…",
    nomic: "🎤 오른쪽 주황색 버튼을 누르고 말씀하세요",
  };

  let root, els, highlights = [], collapseTimer = null, raf = null;

  function init({ onMicClick }) {
    if (document.getElementById(HOST_ID)) return;
    const host = document.createElement("div");
    host.id = HOST_ID;
    document.documentElement.appendChild(host);
    root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>${CSS}</style>
      <div class="layer">
        <div class="hls"></div>
        <div class="bubble compact">
          <div class="status"></div>
          <div class="user"></div>
          <div class="ai"></div>
          <div class="confirm"><button class="yes">네, 눌러 주세요</button><button class="no">아니요</button></div>
        </div>
        <button class="mic" title="눌러서 말하기"><span>🎤</span>말하기</button>
      </div>`;
    const $ = (s) => root.querySelector(s);
    els = { hls: $(".hls"), bubble: $(".bubble"), status: $(".status"), user: $(".user"), ai: $(".ai"),
      confirm: $(".confirm"), yes: $(".yes"), no: $(".no"), mic: $(".mic") };
    els.mic.addEventListener("click", onMicClick);
    setStatus("wake");
  }

  function setStatus(key) {
    els.status.textContent = STATUS[key] ?? key;
    els.mic.classList.toggle("listening", key === "question" || key === "confirm");
  }

  /** 말풍선에 안내 문장 표시. 일정 시간 뒤 작게 접힘. */
  function say(text, { user } = {}) {
    if (user !== undefined) els.user.textContent = user ? `“${user}”` : "";
    els.ai.textContent = text;
    els.bubble.classList.remove("compact");
    clearTimeout(collapseTimer);
  }
  function collapseLater(ms = 8000) {
    clearTimeout(collapseTimer);
    collapseTimer = setTimeout(() => {
      els.bubble.classList.add("compact");
      els.user.textContent = "";
    }, ms);
  }
  function showUserSpeech(text) {
    els.user.textContent = text ? `“${text}”` : "";
  }

  // ── 하이라이트: 키오스크 요소는 건드리지 않고, 그 위치에 상자를 따라 그립니다 ──
  function highlight(targets) {
    clearHighlights();
    highlights = targets.map((el) => {
      const box = document.createElement("div");
      box.className = "hl";
      els.hls.appendChild(box);
      return { el, box };
    });
    highlights[0]?.el.scrollIntoView({ behavior: "smooth", block: "center" });
    track();
  }
  function track() {
    cancelAnimationFrame(raf);
    highlights = highlights.filter(({ el, box }) => {
      // 화면이 바뀌어 버튼이 사라지면 하이라이트도 지움
      if (!el.isConnected || !el.checkVisibility()) {
        box.remove();
        return false;
      }
      const r = el.getBoundingClientRect();
      Object.assign(box.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
      return true;
    });
    if (highlights.length) raf = requestAnimationFrame(track);
  }
  function clearHighlights() {
    cancelAnimationFrame(raf);
    highlights.forEach(({ box }) => box.remove());
    highlights = [];
  }

  /** 대신 누르기 확인 버튼 → Promise<boolean> */
  let confirmResolve = null;
  function askConfirm() {
    els.confirm.classList.add("show");
    return new Promise((resolve) => {
      confirmResolve = resolve;
      els.yes.onclick = () => resolve(true);
      els.no.onclick = () => resolve(false);
    });
  }
  function hideConfirm() {
    els.confirm.classList.remove("show");
    confirmResolve?.(false);
    confirmResolve = null;
  }

  EK.overlay = { init, setStatus, say, collapseLater, showUserSpeech, highlight, clearHighlights, askConfirm, hideConfirm, HOST_ID };
})();
