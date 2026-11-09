// 하루커피 키오스크 — 실제 매장처럼 "어려운" 키오스크
// 흐름: 광고(터치) → 메뉴 → 옵션 → (끼워 팔기 창) → 결제하기 → 매장/포장 → 포인트 적립 → 결제 수단 → 완료(영수증)
// 시간 제한: TIME_LIMIT 초 동안 아무것도 안 누르면 경고 후 처음 화면으로 (담은 메뉴는 사라짐)

import {
  CATEGORIES, MENU, SIZES, SYRUPS, ICE_LEVELS, SHOT_PRICE, UPSELL, UPSELL_DISCOUNT, PAY_METHODS, findMenu, won,
} from "./menu.js";

const $ = (s) => document.querySelector(s);
const TIME_LIMIT = 90; // 초
const WARN_AT = 15; // 남은 시간이 이만큼이면 경고 창

const ADS = [
  { badge: "AUTUMN NEW", photo: "pumpkin", title: "달콤한 가을,<br />단호박 라떼", sub: "10.1 ~ 11.30 한정 · 사이즈업 무료", bg: "ad-pumpkin" },
  { badge: "EVENT", photo: "strawberry-sm", title: "딸기 스무디<br />오후 2시~5시 20% 할인", sub: "멤버십 적립 시 추가 5% 적립", bg: "ad-berry" },
];

// 메뉴 사진 (img/메뉴id.webp). 사진이 없으면 이모지로 대신 보여 줌
const photo = (m) => `<img src="img/${m.id}.webp" alt="" data-e="${m.emoji}" onerror="this.replaceWith(this.dataset.e)" />`;

const initialState = () => ({
  screen: "attract", // attract | menu | option | point | pay | done
  modal: null, // upsell | place | paying | timeout
  cat: "best",
  cart: [], // { itemId, temp, size, shot, syrup, ice, qty, unit, upsell }
  draft: null, // 옵션 화면에서 고르는 중인 것
  place: null, // "매장" | "포장"
  phone: "", // 010 뒤 8자리
  paying: null,
  payLeft: 0,
  orderNo: null,
  receipt: null,
});
let S = initialState();
let lastActive = Date.now();
let adIndex = 0;

// ── 계산 ───────────────────────────────────────────
function unitPrice(d) {
  const m = findMenu(d.itemId);
  let p = m.price;
  if (d.size) p += SIZES.find((s) => s.id === d.size).extra;
  p += (d.shot ?? 0) * SHOT_PRICE;
  if (d.syrup && d.syrup !== "none") p += SYRUPS.find((s) => s.id === d.syrup).extra;
  return p;
}
function optText(d) {
  const parts = [];
  if (d.temp) parts.push(d.temp);
  if (d.size) parts.push(SIZES.find((s) => s.id === d.size).name);
  if (d.shot) parts.push(`샷+${d.shot}`);
  if (d.syrup && d.syrup !== "none") parts.push(`${SYRUPS.find((s) => s.id === d.syrup).name}시럽`);
  if (d.temp === "ICE" && d.ice && d.ice !== "보통") parts.push(`얼음 ${d.ice}`);
  return parts.join(" · ");
}
function missingOpts(d) {
  const m = findMenu(d.itemId);
  const miss = [];
  if (m.opts.temp === true && !d.temp) miss.push("온도");
  if (m.opts.size && !d.size) miss.push("사이즈");
  return miss;
}
const cartCount = () => S.cart.reduce((n, c) => n + c.qty, 0);
const cartTotal = () => S.cart.reduce((n, c) => n + c.unit * c.qty, 0);

// ── 화면 ───────────────────────────────────────────
function attractView() {
  const ad = ADS[adIndex % ADS.length];
  return `<div class="attract tap" data-act="start">
      <div class="ad ${ad.bg}" id="ad">
        <span class="ad-badge">${ad.badge}</span>
        <img class="ad-photo" src="img/${ad.photo}.webp" alt="" />
        <div class="ad-title">${ad.title}</div>
        <div class="ad-sub">${ad.sub}</div>
      </div>
      <div class="touch">주문하시려면 화면을 터치해 주세요<small>Touch the screen to order</small>
        <div class="langs">${[["ko", "한국어"], ["en", "English"], ["zh", "中文"], ["ja", "日本語"]]
          .map(([k, t]) => `<span class="lg tap ${k === "ko" ? "on" : ""}" data-act="lang" data-arg="${k}">${t}</span>`)
          .join("")}</div>
      </div>
    </div>`;
}

function card(m) {
  return `<div class="card tap" data-act="open" data-arg="${m.id}">
      ${m.tag ? `<span class="tag tag-${m.tag}">${m.tag}</span>` : ""}
      <div class="pic">${photo(m)}</div>
      <div class="nm">${m.name}</div>
      <div class="en">${m.en}</div>
      <div class="pr">${won(m.price)}</div>
      ${m.opts.temp === "ice" ? `<span class="ice-only">ICE ONLY</span>` : ""}
    </div>`;
}

function menuView() {
  const items = MENU.filter((m) => m.cats.includes(S.cat));
  const rows = S.cart.length
    ? S.cart
        .map((c, i) => {
          const m = findMenu(c.itemId);
          return `<div class="ci">
            <div class="ci-info"><span class="ci-name">${m.name}</span><span class="ci-opt">${optText(c) || (m.dessert ? "디저트" : "")}</span></div>
            <div class="ci-qty"><span class="q tap" data-act="cq" data-arg="${i}:-1">−</span><b>${c.qty}</b><span class="q tap" data-act="cq" data-arg="${i}:1">+</span></div>
            <span class="ci-price">${won(c.unit * c.qty)}</span>
            <span class="x tap" data-act="cdel" data-arg="${i}">✕</span>
          </div>`;
        })
        .join("")
    : `<div class="ci-empty">메뉴를 선택해 주세요</div>`;

  return `<div class="banner tap" data-act="open" data-arg="pumpkin">🎃 가을 한정 <b>단호박 라떼</b> 출시! 지금 주문 시 사이즈업 무료 <span class="more">자세히 ›</span></div>
    <div class="menu-body">
      <nav class="side">${CATEGORIES.map((c) => `<div class="side-item tap ${c.id === S.cat ? "on" : ""}" data-act="cat" data-arg="${c.id}">${c.name}</div>`).join("")}</nav>
      <section class="grid" id="grid">${items.map(card).join("")}</section>
    </div>
    <div class="cart-bar">
      <div class="cart-head"><span>🛒 주문내역 <b class="count">${cartCount()}</b></span><span class="clear tap" data-act="clear">전체삭제</span></div>
      <div class="cart-items">${rows}</div>
      <div class="cart-foot">
        <div class="total"><small>총 결제금액</small><b>${won(cartTotal())}</b></div>
        <div class="pay-btn tap" data-act="checkout">결제하기</div>
      </div>
    </div>`;
}

const chip = (act, arg, label, on, extra = "") =>
  `<div class="chip tap ${on ? "on" : ""}" data-act="${act}" data-arg="${arg}">${label}${extra ? `<small>${extra}</small>` : ""}</div>`;
const stepper = (act, value, unit = "") =>
  `<div class="stepper"><span class="q tap" data-act="${act}" data-arg="-1">−</span><b>${value}${unit}</b><span class="q tap" data-act="${act}" data-arg="1">+</span></div>`;

function optionView() {
  const d = S.draft;
  const m = findMenu(d.itemId);
  const o = m.opts;
  const req = `<em class="req">필수</em>`;
  let body = "";
  if (o.temp === true) {
    body += `<div class="og"><div class="og-t">온도 ${req}</div><div class="chips two">
      ${chip("temp", "HOT", "HOT", d.temp === "HOT")}${chip("temp", "ICE", "ICE", d.temp === "ICE")}</div></div>`;
  } else if (o.temp === "ice") {
    body += `<div class="og"><div class="og-t">온도</div><div class="chips two"><div class="chip on fixed">ICE ONLY</div></div></div>`;
  }
  if (o.size) {
    body += `<div class="og"><div class="og-t">사이즈 ${req}</div><div class="chips three">
      ${SIZES.map((s) => chip("size", s.id, s.name, d.size === s.id, s.extra ? `+${won(s.extra)}` : "")).join("")}</div></div>`;
  }
  if (o.shot) {
    body += `<div class="og row"><div class="og-t">샷 추가 <span class="hint">(+${won(SHOT_PRICE)}/샷)</span></div>${stepper("shot", d.shot)}</div>`;
  }
  if (o.syrup) {
    body += `<div class="og"><div class="og-t">시럽 추가</div><div class="chips four">
      ${SYRUPS.map((s) => chip("syrup", s.id, s.name, d.syrup === s.id, s.extra ? `+${won(s.extra)}` : "")).join("")}</div></div>`;
  }
  if (d.temp === "ICE") {
    body += `<div class="og"><div class="og-t">얼음량</div><div class="chips three">
      ${ICE_LEVELS.map((l) => chip("ice", l, l, d.ice === l)).join("")}</div></div>`;
  }
  body += `<div class="og row"><div class="og-t">수량</div>${stepper("qty", d.qty, "개")}</div>`;

  const ok = missingOpts(d).length === 0;
  return `<div class="opt-screen">
      <div class="opt-top"><span class="icon-btn tap" data-act="back">←</span><span class="opt-top-t">옵션 선택</span></div>
      <div class="opt-hero">
        <div class="pic big">${photo(m)}</div>
        <div><div class="nm">${m.name}</div><div class="en">${m.en}</div><div class="pr">${won(m.price)}</div></div>
      </div>
      <div class="opt-body" id="opt-body">${body}</div>
      <div class="opt-foot">
        <div class="opt-sum"><span>${optText(d) || "옵션을 선택해 주세요"}</span><b>${won(unitPrice(d) * d.qty)}</b></div>
        <div class="add-btn tap ${ok ? "" : "off"}" data-act="add">주문 담기</div>
      </div>
    </div>`;
}

function pointView() {
  const p = S.phone.padEnd(8, "_");
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "전체삭제", "0", "⌫"];
  return `<div class="point">
      <div class="pt-title">포인트를 적립하시겠어요?</div>
      <div class="pt-sub">휴대폰 번호를 입력하시면 결제 금액의 5%가 적립됩니다</div>
      <div class="pt-num">010 - ${p.slice(0, 4)} - ${p.slice(4)}</div>
      <div class="pad">${keys.map((k) => `<div class="key tap ${k.length > 1 ? "small" : ""}" data-act="key" data-arg="${k}">${k}</div>`).join("")}</div>
      <div class="pt-ok tap ${S.phone.length === 8 ? "" : "off"}" data-act="save-point">적립하기</div>
      <div class="pt-skip tap" data-act="skip-point">적립 안 함</div>
    </div>`;
}

function payView() {
  return `<div class="pay">
      <div class="pay-top"><span class="icon-btn tap" data-act="back-cart">←</span><span class="opt-top-t">결제</span></div>
      <div class="pay-title">결제 수단을 선택해 주세요</div>
      <div class="pay-sum">${S.place ?? ""} · 총 ${cartCount()}개 <b>${won(cartTotal())}</b></div>
      <div class="pay-grid">${PAY_METHODS.map((p) => `<div class="pm tap" data-act="pay" data-arg="${p.id}"><span class="pm-ico">${p.emoji}</span>${p.name}</div>`).join("")}</div>
      <div class="pay-note">※ 카드 결제 시 IC칩이 위로 오도록 꽂아 주세요</div>
    </div>`;
}

function doneView() {
  const asked = S.receipt === null;
  return `<div class="done">
      <div class="done-ok">✓</div>
      <div class="done-t">결제가 완료되었습니다</div>
      <div class="ticket"><small>주문번호</small><b>${S.orderNo}</b></div>
      <div class="done-sub">음료가 준비되면 번호로 불러 드립니다</div>
      ${
        asked
          ? `<div class="rc-q">영수증을 출력하시겠습니까?</div>
             <div class="rc-row"><div class="rc tap" data-act="receipt" data-arg="yes">출력</div><div class="rc tap" data-act="receipt" data-arg="no">출력 안 함</div></div>`
          : `<div class="rc-q thanks">${S.receipt === "yes" ? "영수증이 출력되었습니다. " : ""}감사합니다. 맛있게 드세요!</div>`
      }
    </div>`;
}

function modalView() {
  if (S.modal === "upsell") {
    return `<div class="modal upsell">
        <div class="m-title">함께 드시면 더 맛있어요 😋</div>
        <div class="m-sub">지금 디저트를 함께 주문하시면 <b>${won(UPSELL_DISCOUNT)} 할인</b></div>
        <div class="up-list">${UPSELL.map((id) => {
          const m = findMenu(id);
          const added = S.cart.some((c) => c.itemId === id && c.upsell);
          return `<div class="up-item">
              <div class="pic">${photo(m)}</div><div class="nm">${m.name}</div>
              <div class="pr"><s>${won(m.price)}</s> ${won(m.price - UPSELL_DISCOUNT)}</div>
              <div class="up-add tap ${added ? "added" : ""}" data-act="upadd" data-arg="${id}">${added ? "담김 ✓" : "+ 담기"}</div>
            </div>`;
        }).join("")}</div>
        <div class="m-main tap" data-act="updone">선택 완료</div>
        <div class="m-skip tap" data-act="updone">추가하지 않을래요</div>
      </div>`;
  }
  if (S.modal === "place") {
    return `<div class="modal place">
        <div class="m-title">식사 장소를 선택해 주세요</div>
        <div class="place-row">
          <div class="pl tap" data-act="place" data-arg="매장"><span>🍽️</span>매장에서 먹어요<small>For here</small></div>
          <div class="pl tap" data-act="place" data-arg="포장"><span>🥤</span>포장해 갈게요<small>Take-out</small></div>
        </div>
        <div class="m-skip tap" data-act="close">취소</div>
      </div>`;
  }
  if (S.modal === "paying") {
    const msg = S.paying === "card" ? "카드를 아래 투입구에 꽂아 주세요" : "휴대폰의 결제 바코드를<br />아래 리더기에 대 주세요";
    return `<div class="modal paying">
        <div class="pay-anim">${S.paying === "card" ? "💳" : "📱"}</div>
        <div class="m-title">${msg}</div>
        <div class="m-sub">결제 대기 중… <b>${S.payLeft}</b>초</div>
        <div class="m-skip tap" data-act="cancel-pay">결제 취소</div>
      </div>`;
  }
  if (S.modal === "timeout") {
    return `<div class="modal timeout">
        <div class="to-ico">⏰</div>
        <div class="m-title">주문 시간이 <b id="to-left">${secondsLeft()}</b>초 남았습니다</div>
        <div class="m-sub">계속 주문하시겠습니까?<br />시간이 지나면 처음 화면으로 돌아갑니다.</div>
        <div class="m-main tap" data-act="keep">계속하기</div>
        <div class="m-skip tap" data-act="home">처음으로</div>
      </div>`;
  }
  return "";
}

// ── 그리기 (다시 그려도 스크롤 위치는 유지) ─────────────
let lastScreen = null;
function render() {
  // 화면이 바뀌면 이전 알림은 지움 (방금 누른 버튼이 띄운 알림은 남김)
  if (S.screen !== lastScreen && Date.now() - toastAt > 100) $("#toast").hidden = true;
  lastScreen = S.screen;
  const keep = ["#grid", "#opt-body", ".cart-items"].map((s) => [s, $(s)?.scrollTop ?? 0]);
  $("#kiosk").dataset.screen = S.screen;
  const views = { attract: attractView, menu: menuView, option: optionView, point: pointView, pay: payView, done: doneView };
  $("#screen").innerHTML = views[S.screen]();
  const modal = modalView();
  $("#modal").innerHTML = modal;
  $("#modal").hidden = !modal;
  keep.forEach(([s, top]) => $(s) && ($(s).scrollTop = top));
  renderTimer();
}

const TIMED = ["menu", "option", "point", "pay"];
const secondsLeft = () => Math.max(0, TIME_LIMIT - Math.floor((Date.now() - lastActive) / 1000));
function renderTimer() {
  const t = $("#timer");
  t.hidden = !TIMED.includes(S.screen);
  const left = secondsLeft();
  t.textContent = `⏱ ${left}초`;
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
function openItem(id) {
  const m = findMenu(id);
  if (m.dessert) {
    addToCart({ itemId: id, qty: 1 });
    toast(`${m.name}을(를) 담았습니다`);
    return;
  }
  S.draft = { itemId: id, temp: m.opts.temp === "ice" ? "ICE" : null, size: null, shot: 0, syrup: "none", ice: "보통", qty: 1 };
  S.screen = "option";
}
function addToCart(d, extra = {}) {
  S.cart.push({ ...d, unit: unitPrice(d) - (extra.upsell ? UPSELL_DISCOUNT : 0), ...extra });
}

const actions = {
  start: () => (S.screen = "menu"),
  lang: (a) => {
    if (a !== "ko") toast("현재 한국어만 지원합니다 · Korean only");
  },
  home: () => {
    S = initialState();
  },
  cat: (a) => (S.cat = a),
  open: (a) => openItem(a),
  back: () => {
    S.draft = null;
    S.screen = "menu";
  },
  temp: (a) => (S.draft.temp = a),
  size: (a) => (S.draft.size = a),
  shot: (a) => (S.draft.shot = Math.max(0, Math.min(3, S.draft.shot + Number(a)))),
  syrup: (a) => (S.draft.syrup = a),
  ice: (a) => (S.draft.ice = a),
  qty: (a) => (S.draft.qty = Math.max(1, Math.min(9, S.draft.qty + Number(a)))),
  add: () => {
    if (missingOpts(S.draft).length) return toast("필수 옵션을 선택해 주세요");
    addToCart(S.draft);
    S.draft = null;
    S.screen = "menu";
    S.modal = "upsell"; // 음료를 담을 때마다 디저트 권유
  },
  upadd: (a) => {
    const i = S.cart.findIndex((c) => c.itemId === a && c.upsell);
    if (i >= 0) S.cart.splice(i, 1);
    else addToCart({ itemId: a, qty: 1 }, { upsell: true });
  },
  updone: () => (S.modal = null),
  cq: (a) => {
    const [i, d] = a.split(":").map(Number);
    S.cart[i].qty = Math.max(1, Math.min(9, S.cart[i].qty + d));
  },
  cdel: (a) => S.cart.splice(Number(a), 1),
  clear: () => (S.cart = []),
  checkout: () => {
    if (!S.cart.length) return toast("메뉴를 먼저 선택해 주세요");
    S.modal = "place";
  },
  close: () => (S.modal = null),
  place: (a) => {
    S.place = a;
    S.modal = null;
    S.screen = "point";
  },
  key: (a) => {
    if (a === "⌫") S.phone = S.phone.slice(0, -1);
    else if (a === "전체삭제") S.phone = "";
    else if (S.phone.length < 8) S.phone += a;
  },
  "save-point": () => {
    if (S.phone.length !== 8) return toast("휴대폰 번호를 끝까지 입력해 주세요");
    toast("포인트 적립 번호가 등록되었습니다");
    S.screen = "pay";
  },
  "skip-point": () => (S.screen = "pay"),
  "back-cart": () => (S.screen = "menu"),
  pay: (a) => {
    if (a === "coupon") return toast("현재 사용할 수 있는 쿠폰이 없습니다");
    S.paying = a;
    S.payLeft = 30;
    S.modal = "paying";
    setTimeout(() => {
      if (S.modal !== "paying" || S.paying !== a) return; // 그 사이 취소한 경우
      Object.assign(S, { modal: null, paying: null, screen: "done", orderNo: `A-${Math.floor(100 + Math.random() * 900)}` });
      render();
    }, 3500);
  },
  "cancel-pay": () => Object.assign(S, { modal: null, paying: null }),
  receipt: (a) => {
    S.receipt = a;
    const no = S.orderNo;
    setTimeout(() => {
      if (S.screen === "done" && S.orderNo === no) {
        S = initialState();
        render();
      }
    }, 6000);
  },
  keep: () => {
    lastActive = Date.now();
    S.modal = null;
  },
};

document.addEventListener("pointerdown", () => (lastActive = Date.now()), true);
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  actions[el.dataset.act]?.(el.dataset.arg);
  render();
});

// 1초마다: 남은 시간 표시, 시간 제한, 결제 대기 시간, 광고 바꾸기
setInterval(() => {
  if (S.modal === "paying" && S.payLeft > 0) {
    S.payLeft--;
    const b = document.querySelector(".paying b");
    if (b) b.textContent = S.payLeft;
  }
  if (!TIMED.includes(S.screen) || S.modal === "paying") return renderTimer();
  const left = secondsLeft();
  if (left <= 0) {
    S = initialState();
    render();
    toast("시간이 초과되어 처음 화면으로 돌아갑니다");
    return;
  }
  if (left <= WARN_AT && S.modal !== "timeout") {
    S.modal = "timeout";
    render();
  }
  const to = document.querySelector("#to-left");
  if (to) to.textContent = left;
  renderTimer();
}, 1000);

setInterval(() => {
  adIndex++;
  if (S.screen === "attract") render();
}, 5000);

render();
