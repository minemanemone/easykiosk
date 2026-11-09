// 키오스크 화면 흐름: 시작(매장/포장) → 메뉴 → 선택사항 → 장바구니 → 결제 → 완료
// AI 보조 도구를 전혀 모르는 '평범한' 키오스크입니다. 보조 도구는 extension/ 에 따로 있습니다.
// 화살표 같은 꾸밈 기호는 버튼 글자에 넣지 않고 CSS로 그립니다. (음성 안내가 기호까지 읽지 않도록)

import { CATEGORIES, MENU, SET_DRINKS, SET_EXTRA_PRICE, PAYMENT_METHODS, findMenu, won } from "./menu.js";

const $ = (sel) => document.querySelector(sel);
const DONE_RETURN_MS = 20_000; // 주문 완료 화면에서 자동으로 처음 화면으로 돌아가는 시간

const initialState = () => ({
  screen: "home",
  orderType: null, // "매장" | "포장"
  category: "burger",
  cart: [], // { itemId, set, drink, temp, qty, unitPrice }
  modal: null, // 선택사항 창: { itemId, set, drink, temp, qty }
  paying: null, // 결제 진행 중인 결제 방법 id
  orderNo: null,
});
let state = initialState();

// ── 화면 렌더링 ─────────────────────────────────────
let lastScreen = null;
function render() {
  if (state.screen !== lastScreen) $("#toast").hidden = true; // 화면이 바뀌면 이전 알림은 지움
  lastScreen = state.screen;
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === `screen-${state.screen}`));
  if (state.screen === "menu") renderMenu();
  if (state.screen === "cart") renderCart();
  if (state.screen === "payment") renderPayment();
  if (state.screen === "done") $("#order-no").textContent = state.orderNo;
  renderSteps();
  renderDock();
  renderModal();
}

const STEP_OF = { home: 1, menu: 2, cart: 3, payment: 4, done: 5 };
function renderSteps() {
  const current = STEP_OF[state.screen];
  document.querySelectorAll("#steps li").forEach((li) => {
    const n = Number(li.dataset.step);
    li.classList.toggle("done", n < current);
    li.classList.toggle("current", n === current);
  });
}

// 메뉴 사진 (img/메뉴id.webp). 사진이 없으면 이모지로 대신 보여 줌
const photo = (id, emoji) => `<img src="img/${id}.webp" alt="" data-e="${emoji}" onerror="this.replaceWith(this.dataset.e)" />`;
const thumb = (m) => `<span class="thumb cat-${m.category}">${photo(m.id, m.emoji)}</span>`;
const cartCount = () => state.cart.reduce((n, c) => n + c.qty, 0);

function renderMenu() {
  $("#category-tabs").innerHTML = CATEGORIES.map(
    (c) => `<button class="tab ${c.id === state.category ? "selected" : ""}" data-action="category" data-arg="${c.id}">
      <span class="tab-emoji">${c.emoji}</span>${c.name}</button>`,
  ).join("");

  $("#menu-grid").innerHTML = MENU.filter((m) => m.category === state.category)
    .map(
      (m) => `<button class="menu-card" data-action="open-item" data-arg="${m.id}">
        ${m.badge ? `<span class="badge">${m.badge}</span>` : ""}
        ${thumb(m)}
        <span class="name">${m.name}</span>
        <span class="desc">${m.desc}</span>
        <span class="price-row">
          <span class="price">${won(m.price)}</span>
          ${m.hasSet ? `<span class="chip">세트 가능</span>` : ""}
        </span>
      </button>`,
    )
    .join("");
}

function optionText(c) {
  const parts = [];
  if (c.set === true) parts.push(`세트(감자튀김 + ${SET_DRINKS.find((d) => d.id === c.drink)?.name})`);
  if (c.set === false) parts.push("단품");
  if (c.temp) parts.push(c.temp);
  return parts.join(", ");
}

function renderCart() {
  const list = $("#cart-list");
  if (state.cart.length === 0) {
    list.innerHTML = `<li class="cart-empty"><span class="empty-icon">🛒</span>장바구니가 비어 있어요.<br />아래 '메뉴 더 고르기'를 눌러 메뉴를 담아 주세요.</li>`;
  } else {
    list.innerHTML = state.cart
      .map((c, i) => {
        const m = findMenu(c.itemId);
        return `<li class="cart-row">
          ${thumb(m)}
          <div class="cart-info">
            <div class="title">${m.name}</div>
            ${optionText(c) ? `<div class="opts">${optionText(c)}</div>` : ""}
            <div class="line-price">${won(c.unitPrice * c.qty)}</div>
          </div>
          <div class="cart-actions">
            <div class="stepper">
              <button data-action="cart-qty" data-arg="${i}:-1">－</button>
              <span class="qty-num">${c.qty}개</span>
              <button data-action="cart-qty" data-arg="${i}:1">＋</button>
            </div>
            <button class="remove" data-action="cart-remove" data-arg="${i}">삭제</button>
          </div>
        </li>`;
      })
      .join("");
  }
  $("#cart-total").textContent = won(cartTotal());
}

const PAYING = {
  card: { icon: "💳", text: "카드를 아래 투입구에 꽂아 주세요" },
  cash: { icon: "💵", text: "현금을 아래 투입구에 넣어 주세요" },
  mobile: { icon: "📱", text: "휴대폰 바코드를 아래에 대 주세요" },
};

function renderPayment() {
  $("#pay-total").textContent = won(cartTotal());
  $("#pay-methods").innerHTML = PAYMENT_METHODS.map(
    (p) => `<button class="pay-card" data-action="pay" data-arg="${p.id}">
      <span class="pay-icon">${p.emoji}</span>
      <span class="pay-text"><span class="pay-name">${p.name}</span><span class="pay-desc">${p.desc}</span></span>
    </button>`,
  ).join("");
  $("#paying").hidden = !state.paying;
  if (state.paying) {
    $("#paying-icon").textContent = PAYING[state.paying].icon;
    $("#paying-text").textContent = PAYING[state.paying].text;
  }
}

/** 화면 아래 고정 영역: 화면마다 다른 버튼 */
function renderDock() {
  const dock = $("#dock");
  let html = "";
  if (state.screen === "menu") {
    const count = cartCount();
    html = `<div class="dock-cart">
        <span class="cart-icon">🛒${count ? `<span class="cart-count">${count}</span>` : ""}</span>
        <span class="dock-text">
          <span class="dock-label">${count ? `담은 메뉴 ${count}개` : "아직 담은 메뉴가 없어요"}</span>
          <span class="dock-total">${won(cartTotal())}</span>
        </span>
      </div>
      <button class="btn btn-xl primary go" data-action="go-cart">장바구니 보기</button>`;
  } else if (state.screen === "cart") {
    html = `<button class="btn btn-xl ghost add-more" data-action="go-menu">메뉴 더 고르기</button>
      <button class="btn btn-xl primary go" data-action="go-payment">결제하기</button>`;
  } else if (state.screen === "payment" && !state.paying) {
    html = `<button class="btn btn-xl ghost back" data-action="go-cart">이전으로</button>`;
  } else if (state.screen === "done") {
    html = `<button class="btn btn-xl primary" data-action="go-home">처음 화면으로</button>`;
  }
  dock.innerHTML = html;
  dock.hidden = !html;
}

function renderModal() {
  const modal = $("#option-modal");
  modal.hidden = !state.modal;
  if (!state.modal) return;
  const o = state.modal;
  const m = findMenu(o.itemId);
  const sel = (cond) => (cond ? "selected" : "");
  let step = 0;
  const section = (title, cards, cols = 2) =>
    `<section class="opt"><h4><span class="opt-num">${++step}</span>${title}</h4><div class="opt-cards cols-${cols}">${cards}</div></section>`;

  let html = `<div class="sheet-head">
      ${thumb(m)}
      <div class="sheet-title"><h3>${m.name}</h3><p>${m.desc}</p></div>
      <button class="sheet-close" data-action="modal-cancel" aria-label="닫기">✕</button>
    </div>
    <div class="sheet-body">`;

  if (m.hasSet) {
    html += section(
      "단품 또는 세트를 골라 주세요",
      `<button class="opt-card ${sel(o.set === false)}" data-action="opt-set" data-arg="single">
         <span class="opt-emoji">${photo(m.id, m.emoji)}</span><span class="opt-name">단품</span>
         <span class="opt-sub">버거만</span><span class="opt-price">${won(m.price)}</span>
       </button>
       <button class="opt-card ${sel(o.set === true)}" data-action="opt-set" data-arg="set">
         <span class="opt-emoji set">${photo(m.id, m.emoji)}${photo("fries", "🍟")}${photo("cola", "🥤")}</span><span class="opt-name">세트</span>
         <span class="opt-sub">감자튀김 + 음료</span><span class="opt-price">${won(m.price + SET_EXTRA_PRICE)}</span>
       </button>`,
    );
    if (o.set === true) {
      html += section(
        "세트 음료를 골라 주세요",
        SET_DRINKS.map(
          (d) => `<button class="opt-card ${sel(o.drink === d.id)}" data-action="opt-drink" data-arg="${d.id}">
            <span class="opt-emoji">${photo(d.id, d.emoji)}</span><span class="opt-name">${d.name}</span></button>`,
        ).join(""),
        3,
      );
    }
  }
  if (m.hasTemp) {
    html += section(
      "따뜻하게 또는 차갑게",
      [["따뜻하게", "☕"], ["차갑게", "🧊"]]
        .map(([t, e]) => `<button class="opt-card ${sel(o.temp === t)}" data-action="opt-temp" data-arg="${t}">
            <span class="opt-emoji">${e}</span><span class="opt-name">${t}</span></button>`)
        .join(""),
    );
  }
  html += `<section class="opt"><h4><span class="opt-num">${++step}</span>수량</h4>
      <div class="stepper stepper-lg">
        <button data-action="qty" data-arg="-1">－</button>
        <span class="qty-num">${o.qty}개</span>
        <button data-action="qty" data-arg="1">＋</button>
      </div>
    </section>
    </div>`;

  const missing = missingOption();
  html += `<div class="sheet-foot">
      ${missing ? `<p class="sheet-need">${missing}</p>` : ""}
      <div class="sheet-buttons">
        <button class="btn btn-xl ghost" data-action="modal-cancel">취소</button>
        <button class="btn btn-xl primary" data-action="modal-add">장바구니에 담기 · ${won(modalUnitPrice() * o.qty)}</button>
      </div>
    </div>`;
  $("#option-box").innerHTML = html;
}

// ── 계산 ───────────────────────────────────────────
const cartTotal = () => state.cart.reduce((sum, c) => sum + c.unitPrice * c.qty, 0);
function modalUnitPrice() {
  const m = findMenu(state.modal.itemId);
  return m.price + (state.modal.set ? SET_EXTRA_PRICE : 0);
}
function missingOption() {
  const o = state.modal;
  const m = findMenu(o.itemId);
  if (m.hasSet && o.set === null) return "단품 또는 세트를 먼저 골라 주세요";
  if (o.set && !o.drink) return "세트 음료를 골라 주세요";
  if (m.hasTemp && !o.temp) return "따뜻하게 또는 차갑게를 골라 주세요";
  return null;
}

// ── 버튼 동작 ──────────────────────────────────────
const actions = {
  "go-home": () => {
    state = initialState();
    $(".kiosk").classList.remove("big-text", "low");
    document.querySelectorAll(".assist").forEach((b) => b.classList.remove("on"));
  },
  // 시작 화면의 언어·접근성 버튼 (실제 키오스크처럼 있지만, 이 시연용 키오스크는 한국어만 지원)
  lang: (arg) => {
    if (arg !== "ko") toast("죄송합니다. 지금은 한국어만 지원합니다");
  },
  "big-text": () => {
    const on = $(".kiosk").classList.toggle("big-text");
    document.querySelector('[data-action="big-text"]').classList.toggle("on", on);
  },
  "low-screen": () => {
    const on = $(".kiosk").classList.toggle("low");
    document.querySelector('[data-action="low-screen"]').classList.toggle("on", on);
  },
  "call-staff": () => toast("직원을 불렀습니다. 잠시만 기다려 주세요"),
  "order-type": (arg) => Object.assign(state, { orderType: arg, screen: "menu" }),
  category: (arg) => (state.category = arg),
  "open-item": (arg) => (state.modal = { itemId: arg, set: null, drink: null, temp: null, qty: 1 }),
  "opt-set": (arg) => Object.assign(state.modal, { set: arg === "set", drink: arg === "set" ? state.modal.drink : null }),
  "opt-drink": (arg) => (state.modal.drink = arg),
  "opt-temp": (arg) => (state.modal.temp = arg),
  qty: (arg) => (state.modal.qty = Math.max(1, Math.min(9, state.modal.qty + Number(arg)))),
  "modal-cancel": () => (state.modal = null),
  "modal-add": () => {
    const missing = missingOption();
    if (missing) return toast(missing);
    const { itemId, set, drink, temp, qty } = state.modal;
    state.cart.push({ itemId, set, drink, temp, qty, unitPrice: modalUnitPrice() });
    state.modal = null;
    toast(`${findMenu(itemId).name}을(를) 장바구니에 담았어요`, "ok");
  },
  "go-cart": () => (state.screen = "cart"),
  "go-menu": () => (state.screen = "menu"),
  "cart-qty": (arg) => {
    const [i, d] = arg.split(":").map(Number);
    state.cart[i].qty = Math.max(1, Math.min(9, state.cart[i].qty + d));
  },
  "cart-remove": (arg) => state.cart.splice(Number(arg), 1),
  "go-payment": () => {
    if (state.cart.length === 0) return toast("먼저 메뉴를 담아 주세요");
    state.screen = "payment";
  },
  pay: (arg) => {
    state.paying = arg;
    // 실제 결제 대신 3초 뒤 완료 처리 (시연용)
    setTimeout(() => {
      if (state.paying !== arg) return; // 그 사이 '처음으로'를 누른 경우
      const orderNo = String(Math.floor(100 + Math.random() * 900));
      Object.assign(state, { paying: null, screen: "done", orderNo });
      render();
      setTimeout(() => {
        if (state.screen === "done" && state.orderNo === orderNo) {
          state = initialState();
          render();
        }
      }, DONE_RETURN_MS);
    }, 3000);
  },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  actions[el.dataset.action]?.(el.dataset.arg);
  render();
});

let toastTimer;
function toast(msg, kind = "") {
  const t = $("#toast");
  t.textContent = msg;
  t.className = `toast ${kind}`;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2500);
}

render();
