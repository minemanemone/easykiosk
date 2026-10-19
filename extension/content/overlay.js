// 오버레이 — 키오스크 화면 위에 덮이는 투명한 층 + 고양이 도우미 "이지"
// 키오스크의 스타일·코드와 섞이지 않도록 Shadow DOM 안에 그립니다.
// 오버레이는 pointer-events: none 이라 터치는 그대로 키오스크로 통과합니다. (고양이·확인 버튼만 예외)
//
// 고양이 상태: idle(눈 깜빡) / listening(귀 쫑긋 + 소리 파동) / thinking(말줄임표) / speaking(목소리 크기대로 입 움직임)
(() => {
  const EK = (globalThis.EK ??= {});
  const HOST_ID = "easykiosk-helper-host";

  // 치즈냥이 얼굴 (viewBox 120×120)
  const CAT_SVG = `
    <svg class="cat-svg" viewBox="0 0 120 120" aria-hidden="true">
      <g class="ear ear-l"><path d="M20 54 L28 10 L57 35 Z" fill="#f29b38"/><path d="M28 45 L32 23 L48 36 Z" fill="#ffc4c4"/></g>
      <g class="ear ear-r"><path d="M100 54 L92 10 L63 35 Z" fill="#f29b38"/><path d="M92 45 L88 23 L72 36 Z" fill="#ffc4c4"/></g>
      <ellipse cx="60" cy="69" rx="47" ry="41" fill="#f7b24f"/>
      <path d="M60 30 v11 M49 32 l3 9 M71 32 l-3 9" stroke="#e0882b" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="60" cy="85" rx="23" ry="16" fill="#fff3e0"/>
      <circle cx="30" cy="81" r="7" fill="#ff8f8f" opacity=".45"/>
      <circle cx="90" cy="81" r="7" fill="#ff8f8f" opacity=".45"/>
      <g class="eyes">
        <g class="eye"><ellipse cx="42" cy="65" rx="6.5" ry="8.5" fill="#2a1f17"/><circle cx="44.6" cy="61.4" r="2.4" fill="#fff"/></g>
        <g class="eye"><ellipse cx="78" cy="65" rx="6.5" ry="8.5" fill="#2a1f17"/><circle cx="80.6" cy="61.4" r="2.4" fill="#fff"/></g>
      </g>
      <path d="M55.5 76 h9 l-4.5 5 z" fill="#e86e78" stroke="#e86e78" stroke-width="2" stroke-linejoin="round"/>
      <path class="mouth-closed" d="M50 84 q5 5 10 0 q5 5 10 0" fill="none" stroke="#6b3a2a" stroke-width="2.6" stroke-linecap="round"/>
      <g class="mouth-open"><ellipse cx="60" cy="89" rx="8" ry="7.5" fill="#7a2f2f"/><ellipse cx="60" cy="93.5" rx="5" ry="3" fill="#ff8a8a"/></g>
      <g stroke="#b9763a" stroke-width="1.8" stroke-linecap="round" opacity=".7">
        <path d="M13 79 l18 2 M14 90 l17 -3 M107 79 l-18 2 M106 90 l-17 -3"/>
      </g>
    </svg>`;

  const CSS = `
    :host { all: initial; }
    .layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;
      font-family: "Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; }

    /* 고양이 + 말풍선 묶음: 하이라이트한 버튼을 가리지 않게 위/아래로 자리를 옮깁니다 */
    .buddy { position: fixed; left: 12px; display: flex; align-items: center; gap: 12px;
      max-width: calc(100vw - 24px); transition: top 0.3s, bottom 0.3s; }
    .buddy.top { top: 12px; }
    .buddy.bottom { bottom: 12px; }

    .cat { pointer-events: auto; position: relative; flex: none; width: 104px; height: 104px;
      border: 4px solid #fff; border-radius: 50%; padding: 0; cursor: pointer;
      background: radial-gradient(circle at 50% 35%, #fff8ec, #ffe2bd);
      box-shadow: 0 8px 24px rgb(0 0 0 / 0.28); transition: transform 0.15s; }
    .cat:active { transform: scale(0.94); }
    .cat-svg { width: 100%; height: 100%; display: block; overflow: visible; }
    .tag { position: absolute; left: 50%; bottom: -10px; transform: translateX(-50%);
      background: #f29b38; color: #fff; font-family: inherit; font-size: 13px; font-weight: 800; line-height: 1;
      padding: 4px 10px; border-radius: 999px; border: 2px solid #fff; white-space: nowrap; }

    .eye { transform-box: fill-box; transform-origin: center; animation: blink 4.5s infinite; }
    .eyes { transition: transform 0.25s; }
    @keyframes blink { 0%, 93%, 100% { transform: scaleY(1); } 96% { transform: scaleY(0.1); } }
    .ear { transform-box: fill-box; transition: transform 0.25s; }
    .ear-l { transform-origin: 70% 100%; }
    .ear-r { transform-origin: 30% 100%; }
    .mouth-open { transform-box: fill-box; transform-origin: center top; transform: scaleY(0); }
    .mouth-closed { transition: opacity 0.1s; }

    .cat.listening .ear-l { transform: rotate(-10deg) translateY(-3px); }
    .cat.listening .ear-r { transform: rotate(10deg) translateY(-3px); }
    .cat.thinking .eyes { transform: translate(3px, -4px); }
    .cat.speaking .mouth-closed { opacity: 0; }
    .cat.speaking .mouth-open { transform: scaleY(calc(0.2 + var(--mouth, 0) * 0.8)); }
    .cat.cheer { animation: hop 0.45s ease-out 3; }
    @keyframes hop { 40% { transform: translateY(-14px) rotate(-4deg); } }

    /* 듣는 중: 소리 파동 */
    .waves { position: absolute; inset: -4px; pointer-events: none; }
    .waves i { position: absolute; inset: 0; border-radius: 50%; border: 4px solid #f29b38; opacity: 0; }
    .cat.listening .waves i { animation: wave 1.6s ease-out infinite; }
    .cat.listening .waves i:nth-child(2) { animation-delay: 0.8s; }
    @keyframes wave { from { transform: scale(1); opacity: 0.7; } to { transform: scale(1.5); opacity: 0; } }

    /* 생각 중: 말줄임표 */
    .dots { position: absolute; top: -8px; right: -10px; display: none; gap: 4px;
      background: #fff; border-radius: 999px; padding: 6px 9px; box-shadow: 0 3px 10px rgb(0 0 0 / 0.2); }
    .dots i { width: 7px; height: 7px; border-radius: 50%; background: #f29b38; animation: dot 1s infinite; }
    .dots i:nth-child(2) { animation-delay: 0.15s; }
    .dots i:nth-child(3) { animation-delay: 0.3s; }
    .cat.thinking .dots { display: flex; }
    @keyframes dot { 50% { transform: translateY(-4px); opacity: 0.4; } }

    /* 말풍선 */
    .bubble { position: relative; box-sizing: border-box; width: min(560px, calc(100vw - 150px));
      background: #141b2b; color: #f9fafb; border-radius: 20px; padding: 12px 18px;
      box-shadow: 0 8px 24px rgb(0 0 0 / 0.3); }
    .bubble::before { content: ""; position: absolute; left: -9px; top: 50%; transform: translateY(-50%);
      border: 10px solid transparent; border-left: 0; border-right-color: #141b2b; }
    .bubble.compact { width: auto; max-width: min(420px, calc(100vw - 150px)); padding: 9px 14px; }
    .bubble.compact .ai, .bubble.compact .user { display: none; }
    .status { font-size: 15px; color: #fcd34d; font-weight: 700; }
    .user { font-size: 15px; color: #9ca3af; margin-top: 2px; }
    .user:empty { display: none; }
    .ai { font-size: 23px; font-weight: 800; line-height: 1.45; margin-top: 4px; }
    .confirm { display: none; gap: 10px; margin-top: 10px; }
    .confirm.show { display: flex; }
    .confirm button { pointer-events: auto; flex: 1; font: inherit; font-size: 20px; font-weight: 800;
      border: 0; border-radius: 14px; padding: 14px; cursor: pointer; }
    .yes { background: #f59e0b; color: #111; }
    .no { background: #374151; color: #f9fafb; }

    /* 하이라이트 */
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
    wake: "모르실 땐 \"도와줘\"라고 불러 주세요",
    question: "듣고 있어요. 말씀해 주세요",
    confirm: "\"네\" 또는 \"아니요\"로 말씀하시거나 아래 버튼을 눌러 주세요",
    thinking: "생각 중이에요…",
    nomic: "저를 누르고 말씀해 주세요",
  };
  const CAT_STATE = { wake: "idle", nomic: "idle", question: "listening", confirm: "listening", thinking: "thinking" };

  let root, els, highlights = [], collapseTimer = null, raf = null;

  function init({ onCatClick }) {
    if (document.getElementById(HOST_ID)) return;
    const host = document.createElement("div");
    host.id = HOST_ID;
    document.documentElement.appendChild(host);
    root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>${CSS}</style>
      <div class="layer">
        <div class="hls"></div>
        <div class="buddy top">
          <button class="cat idle" title="눌러서 말하기">
            <span class="waves"><i></i><i></i></span>
            ${CAT_SVG}
            <span class="dots"><i></i><i></i><i></i></span>
            <span class="tag">이지</span>
          </button>
          <div class="bubble compact">
            <div class="status"></div>
            <div class="user"></div>
            <div class="ai"></div>
            <div class="confirm"><button class="yes">네, 눌러 주세요</button><button class="no">아니요</button></div>
          </div>
        </div>
      </div>`;
    const $ = (s) => root.querySelector(s);
    els = { hls: $(".hls"), buddy: $(".buddy"), cat: $(".cat"), bubble: $(".bubble"), status: $(".status"),
      user: $(".user"), ai: $(".ai"), confirm: $(".confirm"), yes: $(".yes"), no: $(".no") };
    els.cat.addEventListener("click", onCatClick);
    setStatus("wake");
  }

  function setCat(state) {
    els.cat.classList.remove("idle", "listening", "thinking");
    els.cat.classList.add(state);
  }

  function setStatus(key) {
    els.status.textContent = STATUS[key] ?? key;
    setCat(CAT_STATE[key] ?? "idle");
  }

  /** 말하는 동안 입 모양 켜기/끄기, 입 크기(0~1) */
  const setSpeaking = (on) => els.cat.classList.toggle("speaking", on);
  const setMouth = (level) => els.cat.style.setProperty("--mouth", level.toFixed(2));

  /** 막힘 감지로 먼저 말 걸 때: 깡충깡충 */
  function cheer() {
    els.cat.classList.remove("cheer");
    void els.cat.offsetWidth; // 애니메이션 다시 시작
    els.cat.classList.add("cheer");
  }

  /** 하이라이트한 버튼이 위쪽에 있으면 고양이·말풍선은 아래로, 아니면 위로 */
  function placeFor(targets) {
    const nearTop = targets.some((el) => el.getBoundingClientRect().top < 230);
    els.buddy.classList.toggle("top", !nearTop);
    els.buddy.classList.toggle("bottom", nearTop);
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
      // 접히면 다시 위로 (아래쪽에 있으면 키오스크의 아래 버튼을 가릴 수 있음)
      // TODO(민지): 키오스크마다 고양이가 버튼을 가리지 않는 자리를 자동으로 찾기
      els.buddy.classList.add("top");
      els.buddy.classList.remove("bottom");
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

  EK.overlay = {
    init, setStatus, setSpeaking, setMouth, cheer, placeFor, say, collapseLater, showUserSpeech,
    highlight, clearHighlights, askConfirm, hideConfirm, HOST_ID,
  };
})();
