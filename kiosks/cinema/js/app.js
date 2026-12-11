// 한빛시네마 무인발권기 — 실제 영화관 기계처럼 "어려운" 키오스크
// 흐름: 광고 → 영화 선택 → 회차 선택 → 인원 선택 → 좌석 선택
//       → (팝콘 콤보 권유 창) → (멤버십 적립) → 결제 → 완료(티켓)
//
// 일부러 넣은 "어려운" 요소
//   · 상영 형식이 영어로만 적혀 있음 (2D / 3D / IMAX / 4DX) + 형식마다 추가 요금  ← 잘못 고르기 쉬움
//   · 회차표가 작은 글씨로 빽빽함
//   · 좌석 격자에서 직접 자리를 골라야 함
//   · 경로우대(만 65세 이상) 요금이 인원 목록 맨 아래 작은 글씨  ← 도우미가 짚어 줄 거리
//   · 팝콘 콤보 권유 창(끼워 팔기), 멤버십 적립(전화번호)
//   · 90초 시간 제한

import { CINEMA, MOVIES, SHOWS, TICKETS, COMBO, ROWS, COLS, TAKEN, findMovie, findShow, won } from "./movies.js";

const $ = (s) => document.querySelector(s);
const TIME_LIMIT = 90;
const WARN_AT = 20;

const initialState = () => ({
  screen: "attract", // attract | movie | show | count | seat | pay | done
  modal: null, // timeout | combo | point | paying
  movieId: null,
  showId: null,
  counts: { adult: 0, teen: 0, senior: 0, disabled: 0 },
  seats: [],
  combo: false,
  phone: "",
  comboShown: false,
  payMethod: null,
  ticketNo: null,
});
let S = initialState();
let lastActive = Date.now();

const movie = () => (S.movieId ? findMovie(S.movieId) : null);
const show = () => (S.movieId && S.showId ? findShow(S.movieId, S.showId) : null);
const people = () => Object.values(S.counts).reduce((a, b) => a + b, 0);
const ticketFee = () =>
  TICKETS.reduce((sum, t) => sum + t.price * S.counts[t.id], 0) + (show()?.extra ?? 0) * people();
const total = () => ticketFee() + (S.combo ? COMBO.now : 0);

// ── 화면 ───────────────────────────────────────────
function attractView() {
  return `<div class="attract tap" data-act="start">
      <div class="at-reel">🎬</div>
      <div class="at-name">${CINEMA.name}</div>
      <div class="at-branch">${CINEMA.branch} · 무인발권기</div>
      <div class="at-strip">${MOVIES.map((m) => `<span>${m.poster}</span>`).join("")}</div>
      <div class="at-touch">화면을 터치하여 예매를 시작하세요<small>Touch to start</small></div>
      <div class="at-note">※ 상영 시작 후 10분이 지나면 발권이 제한됩니다 · 현장 환불은 매표소에서</div>
    </div>`;
}

function movieView() {
  return `<div class="page">
      <div class="page-top"><span class="pt-step">STEP 1 / 5</span><h2>보실 영화를 선택하세요</h2></div>
      <div class="mv-grid" id="mv-grid">${MOVIES.map(
        (m) => `<div class="mv tap ${m.id === S.movieId ? "on" : ""}" data-act="movie" data-arg="${m.id}">
          <div class="mv-poster">${m.poster}${m.hot ? `<span class="hot">예매율 1위</span>` : ""}</div>
          <div class="mv-info">
            <div class="mv-title"><span class="grade g${m.grade}">${m.grade}</span>${m.title}</div>
            <div class="mv-sub">${m.genre} · ${m.run}분</div>
          </div>
        </div>`,
      ).join("")}</div>
      <div class="page-foot"><div class="btn ghost tap" data-act="home">처음으로</div>
        <div class="btn tap" data-act="to-show">다음</div></div>
    </div>`;
}

function showView() {
  const list = SHOWS[S.movieId] ?? [];
  return `<div class="page">
      <div class="page-top"><span class="pt-step">STEP 2 / 5</span><h2>${movie().title} — 상영 회차를 선택하세요</h2></div>
      <div class="sh-list" id="sh-list">${list
        .map(
          (s) => `<div class="sh tap ${s.id === S.showId ? "on" : ""} ${s.left < 10 ? "few" : ""}" data-act="show" data-arg="${s.id}">
          <span class="sh-time">${s.time}</span>
          <span class="sh-fmt f${s.fmt}">${s.fmt}</span>
          <span class="sh-hall">${s.hall}</span>
          <span class="sh-left">잔여 ${s.left}석</span>
          <span class="sh-extra">${s.extra ? `+${won(s.extra)}` : ""}</span>
        </div>`,
        )
        .join("")}</div>
      <p class="foot-note">※ 2D는 일반 상영, 3D는 안경을 쓰고 보는 입체 상영, IMAX·4DX는 특수관으로 1인당 요금이 추가됩니다.</p>
      <div class="page-foot"><div class="btn ghost tap" data-act="to-movie">이전</div>
        <div class="btn tap" data-act="to-count">다음</div></div>
    </div>`;
}

function countView() {
  return `<div class="page">
      <div class="page-top"><span class="pt-step">STEP 3 / 5</span><h2>관람 인원을 선택하세요</h2></div>
      <div class="tk-list">${TICKETS.map(
        (t) => `<div class="tk ${S.counts[t.id] ? "on" : ""}">
          <div class="tk-name">${t.name}<span class="tk-price">${won(t.price)}</span>
            ${t.note ? `<span class="tk-note">${t.note}</span>` : ""}</div>
          <div class="stepper">
            <div class="st tap" data-act="count" data-arg="${t.id}|-1">−</div>
            <span class="st-num">${S.counts[t.id]}</span>
            <div class="st tap" data-act="count" data-arg="${t.id}|1">+</div>
          </div>
        </div>`,
      ).join("")}</div>
      <p class="foot-note">※ 경로·우대 요금은 만 65세 이상 또는 복지카드 소지자에 한하며, 입장 시 신분증을 확인합니다.
        해당되시면 성인 대신 경로를 선택하세요.</p>
      <div class="sum-bar"><span>${people()}명</span><b>${won(ticketFee())}</b></div>
      <div class="page-foot"><div class="btn ghost tap" data-act="to-show">이전</div>
        <div class="btn tap" data-act="to-seat">좌석 선택</div></div>
    </div>`;
}

function seatView() {
  const need = people();
  return `<div class="page">
      <div class="page-top"><span class="pt-step">STEP 4 / 5</span><h2>좌석을 ${need}개 선택하세요 (${S.seats.length}/${need})</h2></div>
      <div class="screen-bar">S C R E E N</div>
      <div class="seat-grid">${ROWS.map(
        (r) => `<div class="seat-row"><span class="rw">${r}</span>${[...Array(COLS)]
          .map((_, i) => {
            const id = `${r}${i + 1}`;
            const taken = TAKEN.includes(id);
            const on = S.seats.includes(id);
            return `<div class="seat ${taken ? "taken" : "tap"} ${on ? "on" : ""}"
              ${taken ? "" : `data-act="seat" data-arg="${id}"`}>${i + 1}</div>`;
          })
          .join("")}</div>`,
      ).join("")}</div>
      <div class="legend"><span><i class="sw"></i>선택 가능</span><span><i class="sw on"></i>내가 고른 자리</span>
        <span><i class="sw taken"></i>이미 팔린 자리</span></div>
      <div class="sum-bar"><span>${S.seats.join(", ") || "선택한 자리 없음"}</span><b>${won(total())}</b></div>
      <div class="page-foot"><div class="btn ghost tap" data-act="to-count">이전</div>
        <div class="btn tap" data-act="to-pay">다음</div></div>
    </div>`;
}

function payView() {
  const s = show();
  const row = (k, v) => `<div class="cf-row"><span>${k}</span><b>${v}</b></div>`;
  return `<div class="page">
      <div class="page-top"><span class="pt-step">STEP 5 / 5</span><h2>결제하실 내용을 확인하세요</h2></div>
      <div class="cf-box">
        ${row("영화", movie().title)}
        ${row("상영", `${s.time} · ${s.hall} · ${s.fmt}`)}
        ${row("인원", TICKETS.filter((t) => S.counts[t.id]).map((t) => `${t.name} ${S.counts[t.id]}명`).join(", "))}
        ${row("좌석", S.seats.join(", "))}
        ${S.combo ? row(COMBO.name, won(COMBO.now)) : ""}
        <div class="cf-row total"><span>결제 금액</span><b>${won(total())}</b></div>
      </div>
      <div class="pay-grid">${[["card", "💳", "신용·체크카드"], ["pay", "📱", "간편결제"], ["gift", "🎟️", "기프트카드·상품권"]]
        .map(([id, ico, name]) => `<div class="pm tap" data-act="pay" data-arg="${id}"><span>${ico}</span>${name}</div>`)
        .join("")}</div>
      <div class="page-foot"><div class="btn ghost tap" data-act="to-seat">이전</div></div>
    </div>`;
}

function doneView() {
  return `<div class="page done">
      <div class="dn-ico">🎟️</div>
      <div class="dn-title">발권이 완료되었습니다</div>
      <div class="tk-no">${S.ticketNo}</div>
      <div class="dn-sub">${movie().title} · ${show().time} · ${show().hall} · ${S.seats.join(", ")}<br />
        티켓은 아래 출력구에서 나옵니다. 상영 10분 전까지 입장해 주세요.</div>
      <div class="btn tap" data-act="home">처음으로</div>
    </div>`;
}

function modalView() {
  if (S.modal === "combo") {
    return `<div class="modal">
        <div class="m-ad">오늘만 이 가격</div>
        <div class="m-ico">🍿</div>
        <div class="m-title">${COMBO.name}을 ${won(COMBO.now)}에 드릴까요?</div>
        <div class="m-sub">${COMBO.sub}<br /><s>${won(COMBO.was)}</s> → <b>${won(COMBO.now)}</b> · 매점에서 바로 받으실 수 있어요</div>
        <div class="btn tap" data-act="combo-yes">네, 추가할게요</div>
        <div class="m-skip tap" data-act="combo-no">괜찮습니다, 티켓만 살게요</div>
      </div>`;
  }
  if (S.modal === "point") {
    return `<div class="modal">
        <div class="m-ico">⭐</div>
        <div class="m-title">멤버십 포인트를 적립하시겠어요?</div>
        <div class="m-sub">휴대폰 번호를 입력하시면 결제 금액의 5%가 포인트로 쌓입니다.</div>
        <div class="ph-box">010 - <span class="ph">${S.phone.padEnd(8, "·")}</span></div>
        <div class="keypad sm">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "지움", "0", "←"]
          .map((k) => `<div class="key tap ${k.length > 1 ? "fn" : ""}" data-act="pkey" data-arg="${k}">${k}</div>`)
          .join("")}</div>
        <div class="btn tap ${S.phone.length === 8 ? "" : "off"}" data-act="point-yes">적립하기</div>
        <div class="m-skip tap" data-act="point-no">적립 안 함</div>
      </div>`;
  }
  if (S.modal === "paying") {
    return `<div class="modal">
        <div class="m-ico">💳</div>
        <div class="m-title">결제를 진행하고 있습니다</div>
        <div class="m-sub">아래 단말기에 카드를 넣거나 대 주세요.<br />카드를 빼지 마십시오.</div>
        <div class="bar"><i></i></div>
      </div>`;
  }
  if (S.modal === "timeout") {
    return `<div class="modal">
        <div class="m-ico">⏰</div>
        <div class="m-title">이용 시간이 <b id="to-left">${secondsLeft()}</b>초 남았습니다</div>
        <div class="m-sub">계속 이용하시겠어요?<br />시간이 지나면 고르신 좌석이 취소됩니다.</div>
        <div class="btn tap" data-act="keep">계속하기</div>
        <div class="btn ghost tap" data-act="home">처음으로</div>
      </div>`;
  }
  return "";
}

// ── 그리기 ─────────────────────────────────────────
let lastScreen = null;
function render() {
  if (S.screen !== lastScreen && Date.now() - toastAt > 100) $("#toast").hidden = true;
  lastScreen = S.screen;
  const keep = ["#mv-grid", "#sh-list"].map((s) => [s, $(s)?.scrollTop ?? 0]);
  $("#kiosk").dataset.screen = S.screen;
  const views = { attract: attractView, movie: movieView, show: showView, count: countView, seat: seatView, pay: payView, done: doneView };
  $("#screen").innerHTML = views[S.screen]();
  const modal = modalView();
  $("#modal").innerHTML = modal;
  $("#modal").hidden = !modal;
  keep.forEach(([s, top]) => $(s) && ($(s).scrollTop = top));
  renderTimer();
}

const TIMED = ["movie", "show", "count", "seat", "pay"];
const secondsLeft = () => Math.max(0, TIME_LIMIT - Math.floor((Date.now() - lastActive) / 1000));
function renderTimer() {
  const t = $("#timer");
  t.hidden = !TIMED.includes(S.screen);
  const left = secondsLeft();
  t.textContent = `남은 시간 ${left}초`;
  t.classList.toggle("warn", left <= 30);
}

let toastTimer;
let toastAt = 0;
function toast(msg) {
  toastAt = Date.now();
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2500);
}

// ── 동작 ───────────────────────────────────────────
const actions = {
  start: () => (S.screen = "movie"),
  home: () => (S = initialState()),
  movie: (a) => {
    if (S.movieId !== a) Object.assign(S, { showId: null, seats: [] });
    S.movieId = a;
  },
  "to-movie": () => (S.screen = "movie"),
  "to-show": () => {
    if (!S.movieId) return toast("보실 영화를 선택해 주세요");
    S.screen = "show";
  },
  show: (a) => {
    if (S.showId !== a) S.seats = [];
    S.showId = a;
  },
  "to-count": () => {
    if (!S.showId) return toast("상영 회차를 선택해 주세요");
    S.screen = "count";
  },
  count: (a) => {
    const [id, n] = a.split("|");
    const next = S.counts[id] + Number(n);
    if (next < 0 || people() + Number(n) > 8) return;
    S.counts[id] = next;
    if (S.seats.length > people()) S.seats = S.seats.slice(0, people());
  },
  "to-seat": () => {
    if (!people()) return toast("관람 인원을 선택해 주세요");
    S.screen = "seat";
  },
  seat: (a) => {
    const i = S.seats.indexOf(a);
    if (i >= 0) return S.seats.splice(i, 1);
    if (S.seats.length >= people()) return toast(`좌석은 ${people()}개까지 고르실 수 있어요`);
    S.seats.push(a);
  },
  "to-pay": () => {
    if (S.seats.length !== people()) return toast(`좌석을 ${people()}개 모두 선택해 주세요`);
    S.screen = "pay";
    // 결제 화면에 처음 들어올 때 한 번만 콤보 권유 창을 띄웁니다 (실제 기계와 같게)
    if (!S.comboShown) {
      S.comboShown = true;
      S.modal = "combo";
    }
  },
  "combo-yes": () => {
    S.combo = true;
    S.modal = null;
  },
  "combo-no": () => (S.modal = null),
  pkey: (a) => {
    if (a === "←") S.phone = S.phone.slice(0, -1);
    else if (a === "지움") S.phone = "";
    else if (S.phone.length < 8) S.phone += a;
  },
  pay: (a) => {
    S.payMethod = a;
    S.modal = "point"; // 결제 직전에 적립을 물어봅니다
  },
  "point-yes": () => {
    if (S.phone.length !== 8) return;
    toast("포인트 적립 번호가 등록되었습니다");
    actions["point-no"]();
  },
  "point-no": () => {
    S.modal = "paying";
    const method = S.payMethod;
    setTimeout(() => {
      if (S.modal !== "paying" || S.payMethod !== method) return;
      S.modal = null;
      S.screen = "done";
      S.ticketNo = `${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 899999)}`;
      const no = S.ticketNo;
      render();
      setTimeout(() => {
        if (S.screen === "done" && S.ticketNo === no) {
          S = initialState();
          render();
        }
      }, 15000);
    }, 3000);
  },
  keep: () => {
    lastActive = Date.now();
    S.modal = null;
  },
};

document.addEventListener("pointerdown", () => (lastActive = Date.now()), true);
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.classList.contains("off")) return;
  actions[el.dataset.act]?.(el.dataset.arg);
  render();
});

setInterval(() => {
  if (!TIMED.includes(S.screen) || S.modal === "paying") return renderTimer();
  const left = secondsLeft();
  if (left <= 0) {
    S = initialState();
    render();
    toast("이용 시간이 초과되어 처음 화면으로 돌아갑니다");
    return;
  }
  if (left <= WARN_AT && !S.modal) {
    S.modal = "timeout";
    render();
  }
  const to = document.querySelector("#to-left");
  if (to) to.textContent = left;
  renderTimer();
}, 1000);

render();
