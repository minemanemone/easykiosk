// 오버레이 — 키오스크 화면 위에 덮이는 투명한 층 + 고양이 도우미 "이지"
// 키오스크의 스타일·코드와 섞이지 않도록 Shadow DOM 안에 그립니다.
// 오버레이는 pointer-events: none 이라 터치는 그대로 키오스크로 통과합니다. (고양이·확인 버튼만 예외)
//
// 고양이 그림·움직임은 cat.js 에 있습니다. (상태: idle / listening / thinking / speaking, 기분: mood-*)
(() => {
  const EK = (globalThis.EK ??= {});
  const HOST_ID = "easykiosk-helper-host";

  const CSS = `
    :host { all: initial; }
    .layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;
      font-family: "Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; }

    /* 고양이 + 말풍선 묶음: 하이라이트한 버튼을 가리지 않게 위/아래로 자리를 옮깁니다 */
    .buddy { position: fixed; left: 12px; display: flex; align-items: center; gap: 12px;
      max-width: calc(100vw - 24px); transition: top 0.3s, bottom 0.3s; }
    .buddy.top { top: 12px; }
    .buddy.bottom { bottom: 34px; } /* 이름표가 화면 아래로 잘리지 않게 (이름표는 고양이보다 22px 아래까지 내려감) */
    /* 키오스크 옆에 빈 공간이 있으면: 그 공간에 고양이를 두고 말풍선은 고양이 아래로 (키오스크를 가리지 않음) */
    .buddy.side { left: var(--side-left, 16px); padding-top: 6px; top: var(--side-top, 16px) !important; bottom: auto !important; width: var(--side-w, 320px);
      flex-direction: column; align-items: flex-end; gap: 30px; } /* 고양이·말풍선을 키오스크 쪽(오른쪽)에 붙임, 이름표가 가리지 않게 간격 */
    .buddy.side .bubble { width: 100%; max-width: none; }
    .buddy.side .bubble.compact { width: auto; max-width: 100%; } /* 짧은 안내일 땐 글자 길이만큼만 */
    .buddy.side .bubble::before { left: auto; right: 44px; top: -14px; transform: none; border-width: 0 12px 14px; border-color: transparent transparent #3fb596; }
    .buddy.side .bubble::after { left: auto; right: 47px; top: -9px; transform: none; border-width: 0 9px 10px; border-color: transparent transparent #fff; }

    ${EK.cat.css}

    /* 말풍선: 흰 바탕 + 민트 테두리 (검은 고양이와 대비, 어르신이 읽기 쉬운 검은 글씨) */
    .bubble { position: relative; box-sizing: border-box; width: min(560px, calc(100vw - 150px));
      background: #fff; color: #1e1a16; border: 3px solid #3fb596; border-radius: 20px; padding: 12px 36px 12px 18px;
      box-shadow: 0 8px 24px rgb(0 0 0 / 0.22); }
    .bubble::before, .bubble::after { content: ""; position: absolute; top: 50%; transform: translateY(-50%);
      border: solid transparent; border-left: 0; }
    .bubble::before { left: -13px; border-width: 11px 13px 11px 0; border-right-color: #3fb596; }
    .bubble::after { left: -8px; border-width: 8px 9px 8px 0; border-right-color: #fff; }
    .bubble.compact { width: auto; max-width: min(420px, calc(100vw - 150px)); padding: 8px 36px 8px 14px; }
    .bubble.compact .ai, .bubble.compact .user { display: none; }
    .status { font-size: 17px; color: #2c937a; font-weight: 800; }
    /* 지금 이지가 무엇을 하는 중인지: 고양이 뒤 색 고리 + 상태 글씨 앞 점 (글자를 못 읽어도 색·움직임으로 알 수 있게) */
    .status::before { content: ""; display: inline-block; width: 10px; height: 10px; border-radius: 50%;
      background: #9aa0a6; margin-right: 6px; vertical-align: 1px; }
    .cat::before { content: ""; position: absolute; left: 50%; top: 54%; width: 104px; height: 104px;
      margin: -52px 0 0 -52px; border-radius: 50%; border: 5px solid transparent; z-index: -1;
      opacity: 0; transition: opacity 0.2s, transform 0.12s; }
    .buddy.st-listening .cat::before { opacity: 1; border-color: #2563eb; box-shadow: 0 0 0 6px rgb(37 99 235 / 0.18);
      transform: scale(calc(1 + var(--mouth, 0) * 0.35)); } /* 목소리가 클수록 고리가 커짐 */
    .buddy.st-listening .status { color: #2563eb; }
    .buddy.st-listening .status::before { background: #2563eb; animation: ek-dot 1s ease-in-out infinite; }
    .buddy.st-thinking .cat::before { opacity: 1; border-color: #f59e0b; border-top-color: transparent;
      animation: ek-spin 0.9s linear infinite; }
    .buddy.st-thinking .status { color: #b45309; }
    .buddy.st-thinking .status::before { background: #f59e0b; }
    .buddy.st-speaking .cat::before { opacity: 1; border-color: #3fb596; animation: ek-ring 1.3s ease-out infinite; }
    .buddy.st-speaking .status::before { background: #3fb596; }
    @keyframes ek-dot { 50% { opacity: 0.2; } }
    @keyframes ek-spin { to { transform: rotate(360deg); } }
    @keyframes ek-ring { 0% { box-shadow: 0 0 0 0 rgb(63 181 150 / 0.45); } 100% { box-shadow: 0 0 0 18px rgb(63 181 150 / 0); } }
    .user { font-size: 15px; color: #6b645a; margin-top: 2px; }
    .user:empty { display: none; }
    .ai { font-size: 23px; font-weight: 800; line-height: 1.45; margin-top: 4px; }

    /* 🎯 주문 목표: 접혀 있어도 항상 보임 */
    .goal { display: none; margin-top: 6px; font-size: 14px; font-weight: 700; color: #1e1a16;
      background: #eaf7f2; border-radius: 10px; padding: 5px 10px; }
    .goal.show { display: block; }
    .goal b { color: #2c937a; }
    /* 말풍선 위 안내 배지 */
    .alert { display: none; width: fit-content; margin-bottom: 6px; font-size: 14px; font-weight: 900;
      color: #fff; border-radius: 999px; padding: 4px 12px; }
    .alert.show { display: block; }
    .alert.upsell, .alert.membership { background: #2c937a; }
    .alert.timeout { background: #f59e0b; color: #1e1a16; }
    .alert.price_check { background: #2563eb; }
    .alert.mismatch { background: #e5484d; }
    .bubble.compact .alert { display: none; }
    /* ⚙️ 설정 — 어르신마다 보기·듣기 편한 정도가 달라서 직접 고르게 */
    .gear { position: absolute; top: 6px; right: 8px; pointer-events: auto; background: none; border: 0;
      font-size: 18px; line-height: 1; padding: 2px; cursor: pointer; opacity: 0.45; }
    .gear:hover { opacity: 1; }
    .settings { display: none; margin-top: 8px; border-top: 2px dashed #ddd6ca; padding-top: 4px; }
    .settings.show { display: block; }
    .settings button { pointer-events: auto; display: flex; justify-content: space-between; align-items: center;
      width: 100%; font: inherit; font-size: 17px; font-weight: 700; color: #1e1a16; background: #f6f3ee;
      border: 0; border-radius: 10px; padding: 9px 12px; margin-top: 6px; cursor: pointer; }
    .settings button b { color: #9aa0a6; }
    .settings button.on { background: #eaf7f2; }
    .settings button.on b { color: #2c937a; }
    /* 글자 크게 */
    .bubble.big .ai { font-size: 30px; }
    .bubble.big .status, .bubble.big .user, .bubble.big .goal, .bubble.big .alert { font-size: 18px; }

    .confirm { display: none; gap: 10px; margin-top: 10px; }
    .confirm.show { display: flex; }
    .confirm button { pointer-events: auto; flex: 1; font: inherit; font-size: 20px; font-weight: 800;
      border: 0; border-radius: 14px; padding: 14px; cursor: pointer; }
    .yes { background: #3fb596; color: #fff; }
    .no { background: #efe7dc; color: #1e1a16; }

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

  // 손님이 고른 설정 (chrome.storage.sync 에 저장) — voice.js 가 말 속도를 여기서 읽습니다.
  const SETTINGS = { caption: false, big: false, slow: false };
  EK.settings = SETTINGS;
  function applySettings() {
    els.bubble.classList.toggle("big", SETTINGS.big);
    for (const b of els.settings.querySelectorAll("button")) {
      const on = SETTINGS[b.dataset.k];
      b.classList.toggle("on", on);
      b.querySelector("b").textContent = on ? "켜짐" : "꺼짐";
    }
    if (SETTINGS.caption) {
      clearTimeout(collapseTimer);
      els.bubble.classList.remove("compact");
    }
  }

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
            ${EK.cat.svg}
            <span class="tag">이지</span>
          </button>
          <div class="bubble compact">
            <button class="gear" title="설정">⚙️</button>
            <div class="alert"></div>
            <div class="status"></div>
            <div class="user"></div>
            <div class="ai"></div>
            <div class="confirm"><button class="yes">네, 눌러 주세요</button><button class="no">아니요</button></div>
            <div class="goal"></div>
            <div class="settings">
              <button data-k="caption">자막 항상 보이기 <b></b></button>
              <button data-k="big">글자 크게 <b></b></button>
              <button data-k="slow">천천히 말하기 <b></b></button>
            </div>
          </div>
        </div>
      </div>`;
    const $ = (s) => root.querySelector(s);
    els = { hls: $(".hls"), buddy: $(".buddy"), cat: $(".cat"), bubble: $(".bubble"), status: $(".status"),
      user: $(".user"), ai: $(".ai"), confirm: $(".confirm"), yes: $(".yes"), no: $(".no"),
      goal: $(".goal"), alert: $(".alert"), gear: $(".gear"), settings: $(".settings") };
    els.cat.addEventListener("click", onCatClick);
    els.gear.addEventListener("click", () => {
      clearTimeout(collapseTimer); // 설정을 보는 동안에는 말풍선이 접히지 않게
      els.bubble.classList.remove("compact");
      els.settings.classList.toggle("show");
    });
    for (const b of els.settings.querySelectorAll("button")) {
      b.addEventListener("click", () => {
        SETTINGS[b.dataset.k] = !SETTINGS[b.dataset.k];
        chrome.storage?.sync.set(SETTINGS).catch(() => {});
        applySettings();
      });
    }
    chrome.storage?.sync
      .get(SETTINGS)
      .then((saved) => (Object.assign(SETTINGS, saved), applySettings()))
      .catch(() => {});
    applySettings();
    setStatus("wake");
  }

  function setCat(state) {
    els.cat.classList.remove("idle", "listening", "thinking");
    els.cat.classList.add(state);
    els.buddy.classList.remove("st-listening", "st-thinking");
    if (state !== "idle") els.buddy.classList.add("st-" + state);
  }

  function setStatus(key) {
    els.status.textContent = STATUS[key] ?? key;
    setCat(CAT_STATE[key] ?? "idle");
  }

  /** 말하는 동안 입 모양 켜기/끄기, 입 크기(0~1) */
  const setSpeaking = (on) => {
    els.cat.classList.toggle("speaking", on);
    els.buddy.classList.toggle("st-speaking", on);
  };
  const setMouth = (level) => els.cat.style.setProperty("--mouth", level.toFixed(2));

  /** 막힘 감지로 먼저 말 걸 때: 깡충깡충 */
  function cheer() {
    els.cat.classList.remove("cheer");
    void els.cat.offsetWidth; // 애니메이션 다시 시작
    els.cat.classList.add("cheer");
  }

  /** 기분 표정: "happy" | "worried" | "surprised" | "wave" | null. ms 가 있으면 그 뒤에 원래대로 */
  let moodTimer = null;
  function setMood(mood, ms) {
    clearTimeout(moodTimer);
    for (const m of EK.cat.MOODS) els.cat.classList.remove(`mood-${m}`);
    if (mood) els.cat.classList.add(`mood-${mood}`);
    if (mood && ms) moodTimer = setTimeout(() => setMood(null), ms);
  }

  /** 눈동자가 그 버튼 쪽을 보게 함 (el 이 없으면 정면) */
  function lookAt(el) {
    let gx = 0, gy = 0;
    if (el?.isConnected) {
      const c = els.cat.getBoundingClientRect();
      const t = el.getBoundingClientRect();
      const dx = t.left + t.width / 2 - (c.left + c.width / 2);
      const dy = t.top + t.height / 2 - (c.top + c.height * 0.4);
      const len = Math.hypot(dx, dy) || 1;
      gx = (dx / len) * EK.cat.GAZE;
      gy = (dy / len) * EK.cat.GAZE;
    }
    els.cat.style.setProperty("--gx", gx.toFixed(2));
    els.cat.style.setProperty("--gy", gy.toFixed(2));
  }

  /** 하이라이트한 버튼이 위쪽에 있으면 고양이·말풍선은 아래로, 아니면 위로 */
  /** 키오스크 화면 영역(area)을 받아, 왼쪽에 빈 공간이 넉넉하면 고양이를 그쪽으로 옮김 */
  const SIDE_MIN = 300; // 이만큼(px) 비어 있어야 옆에 둠
  function fitArea(area) {
    if (!els) return;
    const side = area.left >= SIDE_MIN;
    els.buddy.classList.toggle("side", side);
    if (side) {
      // 키오스크 바로 왼쪽에 붙여 둠 (화면 구석에 멀리 떨어져 있지 않게), 키오스크와 28px 띄움
      const w = Math.min(area.left - 44, 460);
      els.buddy.style.setProperty("--side-w", `${w}px`);
      els.buddy.style.setProperty("--side-left", `${area.left - w - 20}px`);
      els.buddy.style.setProperty("--side-top", `${Math.max(16, area.top)}px`);
    }
  }
  EK.onArea = fitArea;
  let resizeTimer;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => EK.readScreen?.(), 300); // 화면을 다시 읽으면 fitArea 가 불림
  });

  function placeFor(targets) {
    if (els.buddy.classList.contains("side")) return setTimeout(() => lookAt(targets[0]), 50); // 옆자리면 옮길 필요 없음
    const nearTop = targets.some((el) => el.getBoundingClientRect().top < 230);
    els.buddy.classList.toggle("top", !nearTop);
    els.buddy.classList.toggle("bottom", nearTop);
    // 자리를 옮긴 뒤(0.3초 이동)에 첫 번째 버튼 쪽을 바라봄
    setTimeout(() => lookAt(targets[0]), 350);
  }

  /** 말풍선에 안내 문장 표시. 일정 시간 뒤 작게 접힘. */
  // 알려 줄 것이 있을 때 말풍선 위에 붙는 표시
  const ALERT_LABEL = {
    upsell: "➕ 추가 메뉴 안내",
    membership: "⭐ 포인트 적립 안내",
    timeout: "⏰ 시간이 얼마 안 남았어요",
    price_check: "🧾 결제 전 주문 확인",
    mismatch: "⚠️ 말씀하신 것과 달라요",
  };
  function say(text, { user, alert } = {}) {
    if (user !== undefined) els.user.textContent = user ? `“${user}”` : "";
    els.ai.textContent = text;
    els.alert.className = `alert ${alert && ALERT_LABEL[alert] ? `show ${alert}` : ""}`;
    els.alert.textContent = ALERT_LABEL[alert] ?? "";
    els.bubble.classList.remove("compact");
    clearTimeout(collapseTimer);
  }

  /** 🎯 손님이 말한 주문 목표를 말풍선 아래에 계속 보여 줌 (빈 문자열이면 숨김) */
  function setGoal(goal) {
    els.goal.classList.toggle("show", Boolean(goal));
    els.goal.innerHTML = goal ? `🎯 <b>주문할 것</b> ${goal.replace(/[<>&]/g, "")}` : "";
  }
  function collapseLater(ms = 8000) {
    clearTimeout(collapseTimer);
    if (SETTINGS.caption) return; // "자막 항상 보이기" 면 접지 않고 계속 보여 줌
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
    if (els) lookAt(null);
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
    init, setStatus, setSpeaking, setMouth, cheer, setMood, lookAt, placeFor, say, setGoal, collapseLater, showUserSpeech,
    highlight, clearHighlights, askConfirm, hideConfirm, HOST_ID,
  };
})();
