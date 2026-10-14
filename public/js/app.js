// 키오스크 화면 흐름: 시작(매장/포장) → 메뉴 → 선택사항 → 장바구니 → 결제 → 완료
// 모든 버튼에는 data-ai-id 를 붙여 AI가 "어떤 버튼을 눌러야 하는지" 가리킬 수 있게 합니다.

import { CATEGORIES, MENU, SET_DRINKS, SET_EXTRA_PRICE, PAYMENT_METHODS, findMenu, won } from "./menu.js";
import { initAssistant, clearHighlights } from "./assistant.js";

const $ = (sel) => document.querySelector(sel);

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
function render() {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === `screen-${state.screen}`));
  if (state.screen === "menu") renderMenu();
  if (state.screen === "cart") renderCart();
  if (state.screen === "payment") renderPayment();
  if (state.screen === "done") $("#order-no").textContent = state.orderNo;
  renderModal();
}

function renderMenu() {
  $("#category-tabs").innerHTML = CATEGORIES.map(
    (c) => `<button data-ai-id="tab-${c.id}" data-action="category" data-arg="${c.id}"
      class="${c.id === state.category ? "selected" : ""}">${c.name}</button>`,
  ).join("");

  $("#menu-grid").innerHTML = MENU.filter((m) => m.category === state.category)
    .map(
      (m) => `<button class="menu-item" data-ai-id="item-${m.id}" data-action="open-item" data-arg="${m.id}"
        data-ai-label="${m.name} ${won(m.price)}">
        <span class="emoji">${m.emoji}</span>
        <span class="name">${m.name}</span>
        <span class="desc">${m.desc}</span>
        <span class="price">${won(m.price)}</span>
      </button>`,
    )
    .join("");

  const count = state.cart.reduce((n, c) => n + c.qty, 0);
  $("#menu-cart-summary").textContent = count ? `담은 메뉴 ${count}개 · ${won(cartTotal())}` : "아직 담은 메뉴가 없어요";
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
    list.innerHTML = `<li class="cart-empty">장바구니가 비어 있어요.<br />'메뉴 더 고르기'를 눌러 메뉴를 담아 주세요.</li>`;
  } else {
    list.innerHTML = state.cart
      .map((c, i) => {
        const m = findMenu(c.itemId);
        return `<li class="cart-row">
          <div>
            <div class="title">${m.name} × ${c.qty}</div>
            <div class="opts">${optionText(c)}</div>
          </div>
          <div class="controls">
            <button data-ai-id="cart-${i}-minus" data-action="cart-qty" data-arg="${i}:-1" data-ai-label="${m.name} 수량 줄이기">－</button>
            <button data-ai-id="cart-${i}-plus" data-action="cart-qty" data-arg="${i}:1" data-ai-label="${m.name} 수량 늘리기">＋</button>
            <button data-ai-id="cart-${i}-remove" data-action="cart-remove" data-arg="${i}" data-ai-label="${m.name} 삭제">삭제</button>
          </div>
          <div class="opts">${won(c.unitPrice * c.qty)}</div>
        </li>`;
      })
      .join("");
  }
  $("#cart-total").textContent = `합계 ${won(cartTotal())}`;
}

function renderPayment() {
  $("#pay-total").textContent = `결제할 금액 ${won(cartTotal())}`;
  $("#pay-methods").innerHTML = PAYMENT_METHODS.map(
    (p) => `<button class="choice" data-ai-id="pay-${p.id}" data-action="pay" data-arg="${p.id}">
      <span class="choice-emoji">${p.emoji}</span>${p.name}</button>`,
  ).join("");
  const paying = $("#paying");
  paying.hidden = !state.paying;
  const msg = { card: "카드를 아래 투입구에 꽂아 주세요", cash: "현금을 투입구에 넣어 주세요", mobile: "휴대폰 화면의 바코드를 아래에 대 주세요" };
  if (state.paying) $("#paying-text").textContent = msg[state.paying];
}

function renderModal() {
  const modal = $("#option-modal");
  modal.hidden = !state.modal;
  if (!state.modal) return;
  const o = state.modal;
  const m = findMenu(o.itemId);
  const sel = (cond) => (cond ? "selected" : "");

  let html = `<h3>${m.emoji} ${m.name}</h3>`;
  if (m.hasSet) {
    html += `<div class="opt-group"><span class="label">① 단품 또는 세트를 골라 주세요</span><div class="choices">
      <button data-ai-id="opt-single" data-action="opt-set" data-arg="single" class="${sel(o.set === false)}">단품 ${won(m.price)}</button>
      <button data-ai-id="opt-set" data-action="opt-set" data-arg="set" class="${sel(o.set === true)}">세트 ${won(m.price + SET_EXTRA_PRICE)}<br /><small>감자튀김 + 음료</small></button>
    </div></div>`;
    if (o.set === true) {
      html += `<div class="opt-group"><span class="label">② 세트 음료를 골라 주세요</span><div class="choices">
        ${SET_DRINKS.map((d) => `<button data-ai-id="drink-${d.id}" data-action="opt-drink" data-arg="${d.id}" class="${sel(o.drink === d.id)}">${d.name}</button>`).join("")}
      </div></div>`;
    }
  }
  if (m.hasTemp) {
    html += `<div class="opt-group"><span class="label">따뜻하게 또는 차갑게</span><div class="choices">
      ${["따뜻하게", "차갑게"].map((t, i) => `<button data-ai-id="temp-${i ? "ice" : "hot"}" data-action="opt-temp" data-arg="${t}" class="${sel(o.temp === t)}">${t}</button>`).join("")}
    </div></div>`;
  }
  html += `<div class="opt-group"><span class="label">수량</span><div class="qty">
      <button data-ai-id="qty-minus" data-action="qty" data-arg="-1" data-ai-label="수량 줄이기">－</button>
      <span>${o.qty}개</span>
      <button data-ai-id="qty-plus" data-action="qty" data-arg="1" data-ai-label="수량 늘리기">＋</button>
    </div></div>
    <div class="bottom-bar">
      <button class="btn-big" data-ai-id="opt-cancel" data-action="modal-cancel">취소</button>
      <button class="btn-big primary" data-ai-id="opt-add" data-action="modal-add">장바구니에 담기 · ${won(modalUnitPrice() * o.qty)}</button>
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
    assistant.reset();
  },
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
    toast(`${findMenu(itemId).name}을(를) 장바구니에 담았어요`);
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
      Object.assign(state, { paying: null, screen: "done", orderNo: String(Math.floor(100 + Math.random() * 900)) });
      render();
    }, 3000);
  },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  assistant.noteInteraction();
  clearHighlights();
  actions[el.dataset.action]?.(el.dataset.arg);
  render();
});

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2500);
}

// ── AI에게 보낼 "현재 화면 상태" ─────────────────────
function getScreenState() {
  const root = state.modal ? $("#option-box") : $(`#screen-${state.screen}`);
  const scope = state.modal ? [root] : [$(".topbar"), root];
  const buttons = scope
    .flatMap((r) => [...r.querySelectorAll("[data-ai-id]")])
    .filter((el) => !el.disabled && el.checkVisibility())
    .map((el) => ({
      id: el.dataset.aiId,
      label: el.dataset.aiLabel || el.textContent.replace(/\s+/g, " ").trim(),
      ...(el.classList.contains("primary") && { primary: true }),
      ...(el.classList.contains("selected") && { selected: true }),
    }));

  const modal = state.modal && {
    menu: findMenu(state.modal.itemId).name,
    chosen: optionText(state.modal) || "아직 고르지 않음",
    qty: state.modal.qty,
    missing: missingOption(),
  };

  return {
    screen: state.screen,
    screenTitle: (state.modal ? root : $(`#screen-${state.screen}`)).dataset.title,
    orderType: state.orderType,
    currentCategory: state.screen === "menu" ? CATEGORIES.find((c) => c.id === state.category).name : undefined,
    optionWindow: modal || undefined,
    paying: state.paying ? `${PAYMENT_METHODS.find((p) => p.id === state.paying).name} 진행 중` : undefined,
    cart: state.cart.map((c) => ({ name: findMenu(c.itemId).name, options: optionText(c), qty: c.qty })),
    total: won(cartTotal()),
    buttons,
  };
}

const assistant = initAssistant({
  getScreenState,
  // 시작 화면·완료 화면에서는 무응답 도움 제안을 하지 않습니다.
  isIdleWatchedScreen: () => !["home", "done"].includes(state.screen) && !state.paying,
});

render();
