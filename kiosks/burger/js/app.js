// 든든버거 무인주문기 — 실제 프랜차이즈 매장 기계의 흐름을 본뜬 시연용 키오스크
// 흐름: 시작(광고·매장/포장·언어) → 쿠폰 광고 창 → 메뉴 → 선택사항(전체 화면)
//       → 주문 확인 → 결제 수단 → 카드 삽입 대기 → 완료
// AI 보조 도구를 전혀 모르는 '평범한' 키오스크입니다. 보조 도구는 extension/ 에 따로 있습니다.

import { STORE_NAME, CATEGORIES, LANGS, MENU, PAYMENT_METHODS, TIME_LIMIT, COUPON_SECONDS, findMenu, photoOf, won } from "./menu.js";

const $ = (s) => document.querySelector(s);
const WARN_AT = 15;
const DONE_RETURN_MS = 15_000;

const initialState = () => ({
  screen: "attract", // attract | menu | confirm | card | done
  modal: null, // coupon | point | timeout
  sheet: null, // 선택사항 창 { itemId, picks, qty }
  orderType: null, // "매장식사" | "포장주문"
  cat: "rec",
  cart: [], // { uid, itemId, picks, qty }
  couponLeft: COUPON_SECONDS,
  phone: "",
  payMethod: null,
  icFirst: true,
  orderNo: null,
});
let S = initialState();
let lastActive = Date.now();
let uid = 0;

// ── 금액 ───────────────────────────────────────────
/** 이 메뉴에서 지금 보여야 할 선택 묶음 (세트를 골라야 나타나는 묶음이 있습니다) */
function groupsOf(item, picks) {
  const gs = item.opts ?? [];
  const setGroup = gs.find((g) => g.id === "set");
  const isCombo = !setGroup || picks?.set?.[0] === "combo";
  return gs.filter((g) => !g.setOnly || isCombo);
}
const optOf = (g, id) => g.opts.find((o) => o.id === id);
function optTotal(item, picks) {
  return groupsOf(item, picks).reduce(
    (sum, g) => sum + (picks[g.id] ?? []).reduce((s, id) => s + (optOf(g, id)?.price ?? 0), 0),
    0,
  );
}
const lineUnit = (line) => findMenu(line.itemId).price + optTotal(findMenu(line.itemId), line.picks);
const lineTotal = (line) => lineUnit(line) * line.qty;
const cartTotal = () => S.cart.reduce((s, l) => s + lineTotal(l), 0);
const cartCount = () => S.cart.reduce((s, l) => s + l.qty, 0);
/** 고른 선택사항을 "이름 +가격" 목록으로 */
function pickList(item, picks) {
  return groupsOf(item, picks).flatMap((g) =>
    (picks[g.id] ?? []).map((id) => optOf(g, id)).filter(Boolean).map((o) => ({ name: o.name, price: o.price })),
  );
}
/** 아직 고르지 않은 필수 묶음의 이름 */
const missingGroups = (item, picks) =>
  groupsOf(item, picks).filter((g) => g.req && !(picks[g.id] ?? []).length).map((g) => g.name);

// ── 화면 ───────────────────────────────────────────
function attractView() {
  return `<div class="attract">
      <div class="ad">
        <div class="ad-text">
          <div class="ad-k">고객님의 따뜻한 말 한마디가<br />저희에게는 ‘꽃다발’입니다.</div>
          <div class="ad-e">Your kind words become a “Flower Bouquet” to us.</div>
          <div class="ad-s">산업안전보건법 제41조에 따라 고객응대근로자 보호 조치가 시행됩니다.<br />
            고객응대근로자에게 폭언, 폭행 등을 하지 말아주세요.</div>
        </div>
        <div class="ad-art">💐</div>
      </div>
      <div class="ad-ctrl"><span>⏮</span><span>⏸</span><span>⏭</span></div>
      <div class="at-body">
        <h1 class="at-title">식사 장소를 선택해 주세요</h1>
        <div class="place-row">
          <div class="place tap" data-act="place" data-arg="매장식사"><span class="pl-ico">🍽️</span><span class="pl-name">매장식사</span></div>
          <div class="place tap" data-act="place" data-arg="포장주문"><span class="pl-ico">🛍️</span><span class="pl-name">포장주문</span></div>
        </div>
        <div class="at-langs">${LANGS.map(
          (l, i) => `<div class="lg tap ${l.id === "ko" ? "on" : ""}" data-act="lang" data-arg="${l.id}" style="--i:${i}">${l.name}</div>`,
        ).join("")}</div>
      </div>
    </div>`;
}

function menuView() {
  const items = MENU.filter((m) => m.cats.includes(S.cat));
  return `<div class="page menu">
      <div class="menu-body">
        <nav class="cats">${CATEGORIES.map(
          (c) => `<div class="cat tap ${c.id === S.cat ? "on" : ""}" data-act="cat" data-arg="${c.id}">${c.name}</div>`,
        ).join("")}</nav>
        <section class="grid" id="grid">${items
          .map((m) => {
            const from = (m.opts ?? []).some((g) => g.opts.some((o) => o.price > 0));
            return `<div class="card tap" data-act="pick" data-arg="${m.id}">
              ${m.badge ? `<span class="badge ${m.badge === "NEW" ? "new" : ""}">${m.badge}</span>` : ""}
              <img class="ph" src="${photoOf(m)}" alt="" />
              <div class="cd-name">${m.name}</div>
              <div class="cd-price">${m.price.toLocaleString("ko-KR")}${from ? " ~" : ""}</div>
            </div>`;
          })
          .join("")}</section>
      </div>
      ${cartBar()}
    </div>`;
}

function cartBar() {
  const empty = !S.cart.length;
  return `<div class="cartbar">
      <div class="cb-top">
        <span class="cb-cnt">주문수 <b>${cartCount()}</b></span>
        <span class="cb-mid">${empty ? "아직 주문 내역을 담지 않으셨습니다." : S.cart.map((l) => `${findMenu(l.itemId).name} ${l.qty}개`).join(" · ")}</span>
        <span class="cb-sum">총 주문금액 <b>${cartTotal().toLocaleString("ko-KR")}</b></span>
      </div>
      <div class="cb-btns">
        <div class="cb-side tap" data-act="barcode">원바코드</div>
        <div class="cb-side tap" data-act="coupon">쿠폰·교환권</div>
        <div class="cb-pay tap ${empty ? "off" : ""}" data-act="to-confirm">결제</div>
      </div>
    </div>`;
}

/** 선택사항 — 실제 기계처럼 화면을 통째로 덮습니다 */
function sheetView() {
  const { itemId, picks, qty } = S.sheet;
  const item = findMenu(itemId);
  const gs = groupsOf(item, picks);
  const chips = pickList(item, picks);
  return `<div class="sheet">
      <div class="sh-head">
        <div class="sh-title">옵션을 선택해주세요</div>
        <div class="sh-item">
          <img class="ph" src="${photoOf(item)}" alt="" />
          <div>
            <div class="si-name">${item.name}</div>
            <div class="si-price">${item.price.toLocaleString("ko-KR")} ~</div>
            <div class="si-desc">${item.desc ?? ""}</div>
          </div>
          <div class="si-nut">영양성분</div>
        </div>
      </div>
      <div class="sh-body" id="sh-body">${gs
        .map((g) => {
          const chosen = picks[g.id] ?? [];
          return `<section class="grp">
            <div class="grp-head"><span class="gh-dot ${chosen.length ? "done" : ""}">✔</span>${g.name}
              ${g.max > 1 ? "" : `<span class="gh-left">선택 가능 수량 <b>${chosen.length ? 0 : 1}</b></span>`}
              <span class="gh-req ${g.req ? "must" : ""}">${g.req ? "필수 선택" : "추가 선택"}</span></div>
            <div class="opts">${g.opts
              .map(
                (o) => `<div class="opt ${o.soldout ? "sold" : "tap"} ${chosen.includes(o.id) ? "on" : ""}"
                  ${o.soldout ? "" : `data-act="opt" data-arg="${g.id}|${o.id}"`}>
                  <span class="op-ico">${o.emoji}</span>
                  ${o.soldout ? `<span class="op-sold">SOLD OUT</span>` : ""}
                  <span class="op-name">${o.name}</span>
                  <span class="op-price">+ ${o.price.toLocaleString("ko-KR")}</span>
                </div>`,
              )
              .join("")}</div>
          </section>`;
        })
        .join("")}</div>
      <div class="sh-foot">
        <div class="sf-chips">${chips
          .map((c) => `<span class="chip">${c.name} <b>+${c.price.toLocaleString("ko-KR")}</b></span>`)
          .join("")}</div>
        <div class="sf-sum">
          <span>선택수 <b>${chips.length}</b></span>
          <span>옵션금액 <b class="y">${optTotal(item, picks).toLocaleString("ko-KR")}</b></span>
          <span class="sf-qty">수량
            <span class="q tap" data-act="sqty" data-arg="-1">−</span><b>${qty}</b><span class="q tap" data-act="sqty" data-arg="1">+</span>
          </span>
          <span class="sf-total">총 금액 <b>${((item.price + optTotal(item, picks)) * qty).toLocaleString("ko-KR")}</b></span>
        </div>
        <div class="sf-btns">
          <div class="sf-cancel tap" data-act="sheet-close">취소</div>
          <div class="sf-add tap" data-act="sheet-add">주문담기</div>
        </div>
      </div>
    </div>`;
}

function confirmView() {
  return `<div class="page confirm">
      <h2 class="cf-title">주문 내역을 확인해 주세요</h2>
      <div class="cf-list" id="cf-list">${S.cart
        .map((l) => {
          const item = findMenu(l.itemId);
          return `<div class="cf-row">
            <img class="ph" src="${photoOf(item)}" alt="" />
            <div class="cf-main">
              <div class="cf-name">${item.name}</div>
              <ul class="cf-opts">${pickList(item, l.picks)
                .map((o) => `<li><span>- ${o.name}</span><b>${o.price ? `+ ${o.price.toLocaleString("ko-KR")}` : "0"}</b></li>`)
                .join("")}</ul>
              <div class="cf-nut">영양성분</div>
            </div>
            <div class="cf-right">
              <div class="stepper"><span class="q tap" data-act="qty" data-arg="${l.uid}|-1">−</span><b>${l.qty}</b><span class="q tap" data-act="qty" data-arg="${l.uid}|1">+</span></div>
              <div class="cf-price">${lineTotal(l).toLocaleString("ko-KR")}</div>
              <div class="cf-del tap" data-act="del" data-arg="${l.uid}">✕</div>
            </div>
          </div>`;
        })
        .join("")}</div>
      <div class="cf-foot">
        <div class="cf-total">총 결제금액 <b>${cartTotal().toLocaleString("ko-KR")}</b></div>
        <div class="pay-row">${PAYMENT_METHODS.map(
          (p) => `<div class="pm ${p.kind} tap" data-act="pay" data-arg="${p.id}"><span>${p.emoji}</span>${p.name}</div>`,
        ).join("")}</div>
      </div>
    </div>`;
}

function cardView() {
  const cash = S.payMethod === "cash";
  return `<div class="page card">
      <h2 class="cf-title">${cash ? "지폐 투입 대기" : "카드 삽입 대기"}</h2>
      <div class="cd-amt"><span>결제할금액</span><b>${cartTotal().toLocaleString("ko-KR")}</b></div>
      <div class="cd-ic">
        <span>현금IC 우선 결제</span>
        <span class="ic-note">현금IC 지원 카드에 한함<br />(캐시백 0.5% 소득공제 30%)</span>
        <span class="sw tap ${S.icFirst ? "on" : ""}" data-act="ic">${S.icFirst ? "ON" : "OFF"}</span>
      </div>
      <p class="cd-small">※ 카드 실적 제외, 5만 원 초과 시 미적용</p>
      <div class="cd-art">${cash ? "💵" : `<div class="cd-slot">▼ IC CARD ▼</div><div class="cd-tap">))</div>`}</div>
      <p class="cd-help">${cash ? "지폐를 아래 투입구에 한 장씩 넣어 주시기 바랍니다." : "인식이안되는 경우 아래 키패드 버튼을 터치해 직접 입력해주시기 바랍니다."}</p>
      <div class="cd-btns"><div class="cd-cancel tap" data-act="to-confirm">취소</div><div class="cd-keypad tap" data-act="keypad">키패드</div></div>
    </div>`;
}

function doneView() {
  return `<div class="page done">
      <div class="dn-title">결제가 완료되었습니다.</div>
      <div class="dn-label">주문번호</div>
      <div class="dn-no">${S.orderNo}</div>
      <div class="dn-sub">ⓘ 출력한 주문번호표를 받아가세요.</div>
      <div class="rc-row">
        ${[["📱", "전자영수증"], ["🧾", "영수증출력"], ["🚫", "영수증미출력"]]
          .map(([i, n]) => `<div class="rc tap" data-act="home"><span>${i}</span>${n}</div>`)
          .join("")}
      </div>
    </div>`;
}

function modalView() {
  if (S.modal === "coupon") {
    return `<div class="modal coupon">
        <div class="cp-top"><span class="cp-now">바로 쓰는</span> 주문 전 확인 필수!</div>
        <div class="cp-big">10종 할인 쿠폰</div>
        <div class="cp-sub">지금 QR 찍고 혜택 받기</div>
        <div class="cp-art">🍔 📱 🍟</div>
        <ul class="cp-list">
          <li><span class="cp-tag">가입 혜택</span> 할인쿠폰 10장 매월 증정</li>
          <li><span class="cp-tag">승급 혜택</span> 세트 교환권 · 버거 교환권</li>
          <li><span class="cp-tag">신제품 시식회</span> 브랜드 행사 초대권</li>
        </ul>
        <div class="cp-ok tap" data-act="coupon-ok">확인(${S.couponLeft})</div>
      </div>`;
  }
  if (S.modal === "point") {
    return `<div class="modal">
        <div class="m-ico">⭐</div>
        <div class="m-title">포인트를 적립하시겠어요?</div>
        <div class="m-sub">휴대폰 번호를 입력하시면 결제 금액의 5%가 적립됩니다.</div>
        <div class="ph-box">010 - <span class="ph-num">${S.phone.padEnd(8, "·")}</span></div>
        <div class="keypad">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "지움", "0", "←"]
          .map((k) => `<div class="key tap ${k.length > 1 ? "fn" : ""}" data-act="pkey" data-arg="${k}">${k}</div>`)
          .join("")}</div>
        <div class="m-ok tap ${S.phone.length === 8 ? "" : "off"}" data-act="point-save">적립하기</div>
        <div class="m-skip tap" data-act="point-skip">적립 안 함</div>
      </div>`;
  }
  if (S.modal === "timeout") {
    return `<div class="modal">
        <div class="m-ico">⏰</div>
        <div class="m-title">이용 시간이 <b id="to-left">${secondsLeft()}</b>초 남았습니다</div>
        <div class="m-sub">계속 주문하시겠어요?<br />시간이 지나면 담으신 메뉴가 사라집니다.</div>
        <div class="m-ok tap" data-act="keep">계속하기</div>
        <div class="m-skip tap" data-act="home">처음으로</div>
      </div>`;
  }
  return "";
}

// ── 그리기 ─────────────────────────────────────────
const STEPS = [["장소", "포장/매장선택"], ["메뉴", "메뉴선택"], ["확인", "주문확인"], ["결제", "결제하기"], ["완료", "결제완료"]];
const STEP_OF = { attract: 1, menu: 2, confirm: 3, card: 4, done: 5 };
const TIMED = ["menu", "confirm", "card"];
const secondsLeft = () => Math.max(0, TIME_LIMIT - Math.floor((Date.now() - lastActive) / 1000));

let lastScreen = null;
function render() {
  if (S.screen !== lastScreen && Date.now() - toastAt > 100) $("#toast").hidden = true;
  lastScreen = S.screen;
  const keep = ["#grid", "#sh-body", "#cf-list"].map((s) => [s, $(s)?.scrollTop ?? 0]);
  const k = $("#kiosk");
  k.dataset.screen = S.screen;
  const views = { attract: attractView, menu: menuView, confirm: confirmView, card: cardView, done: doneView };
  $("#screen").innerHTML = views[S.screen]();

  const step = STEP_OF[S.screen];
  $("#steps").innerHTML = STEPS.map(
    ([, long], i) => `<li class="${i + 1 < step ? "done" : i + 1 === step ? "now" : ""}"><span class="n">${i + 1}</span>${long}</li>`,
  ).join("");
  $("#langs").innerHTML = LANGS.map((l) => `<span class="lg2 ${l.id === "ko" ? "on" : ""}">${l.name}</span>`).join("");

  $("#sheet").innerHTML = S.sheet ? sheetView() : "";
  $("#sheet").hidden = !S.sheet;
  const modal = modalView();
  $("#modal").innerHTML = modal;
  $("#modal").hidden = !modal;
  keep.forEach(([s, top]) => $(s) && ($(s).scrollTop = top));
  renderTimer();
}

function renderTimer() {
  const t = $("#timer");
  const on = TIMED.includes(S.screen);
  t.hidden = !on;
  const left = secondsLeft();
  t.textContent = `00:${String(left).padStart(2, "0")}`;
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
  home: () => (S = initialState()),
  place: (a) => {
    S.orderType = a;
    S.screen = "menu";
    S.modal = "coupon"; // 실제 기계처럼 주문 직전에 광고 창이 한 번 뜹니다
    S.couponLeft = COUPON_SECONDS;
  },
  lang: (a) => a !== "ko" && toast("현재 한국어만 제공합니다 · Korean only"),
  "coupon-ok": () => (S.modal = null),
  cat: (a) => (S.cat = a),
  pick: (a) => (S.sheet = { itemId: a, picks: {}, qty: 1 }),
  opt: (a) => {
    const [gid, oid] = a.split("|");
    const item = findMenu(S.sheet.itemId);
    const g = (item.opts ?? []).find((x) => x.id === gid);
    const cur = S.sheet.picks[gid] ?? [];
    if (cur.includes(oid)) S.sheet.picks[gid] = cur.filter((x) => x !== oid);
    else if (g.max === 1) S.sheet.picks[gid] = [oid];
    else if (cur.length >= g.max) return toast(`${g.name}은(는) ${g.max}개까지 고르실 수 있어요`);
    else S.sheet.picks[gid] = [...cur, oid];
    // 세트를 풀면 세트에만 있는 선택도 함께 지웁니다
    if (gid === "set" && oid !== "combo") for (const x of item.opts) if (x.setOnly) delete S.sheet.picks[x.id];
  },
  sqty: (a) => (S.sheet.qty = Math.max(1, Math.min(20, S.sheet.qty + Number(a)))),
  "sheet-close": () => (S.sheet = null),
  "sheet-add": () => {
    const item = findMenu(S.sheet.itemId);
    const miss = missingGroups(item, S.sheet.picks);
    if (miss.length) return toast(`${miss[0]}은(는) 꼭 고르셔야 합니다`);
    S.cart.push({ uid: ++uid, itemId: S.sheet.itemId, picks: S.sheet.picks, qty: S.sheet.qty });
    S.sheet = null;
    toast("주문 내역에 담았습니다");
  },
  barcode: () => toast("바코드를 아래 리더기에 대 주세요"),
  coupon: () => toast("쿠폰·교환권 바코드를 아래 리더기에 대 주세요"),
  "to-confirm": () => {
    if (!S.cart.length) return toast("메뉴를 먼저 담아 주세요");
    S.screen = "confirm";
  },
  qty: (a) => {
    const [u, n] = a.split("|");
    const line = S.cart.find((l) => l.uid === Number(u));
    line.qty += Number(n);
    if (line.qty < 1) S.cart = S.cart.filter((l) => l !== line);
    if (!S.cart.length) S.screen = "menu";
  },
  del: (a) => {
    S.cart = S.cart.filter((l) => l.uid !== Number(a));
    if (!S.cart.length) S.screen = "menu";
  },
  pay: (a) => {
    if (a === "discount") return toast("할인 쿠폰 바코드를 아래 리더기에 대 주세요");
    if (a === "point") {
      S.modal = "point";
      return;
    }
    S.payMethod = a;
    S.screen = "card";
    const method = a;
    setTimeout(() => {
      if (S.screen !== "card" || S.payMethod !== method) return;
      actions.finish();
      render();
    }, 4000);
  },
  pkey: (a) => {
    if (a === "←") S.phone = S.phone.slice(0, -1);
    else if (a === "지움") S.phone = "";
    else if (S.phone.length < 8) S.phone += a;
  },
  "point-save": () => {
    if (S.phone.length !== 8) return;
    toast("포인트 적립 번호가 등록되었습니다");
    S.modal = null;
  },
  "point-skip": () => (S.modal = null),
  ic: () => (S.icFirst = !S.icFirst),
  keypad: () => toast("아래 키패드로 카드 번호를 직접 입력해 주세요"),
  finish: () => {
    S.screen = "done";
    S.orderNo = String(100 + Math.floor(Math.random() * 800));
    const no = S.orderNo;
    setTimeout(() => {
      if (S.screen === "done" && S.orderNo === no) {
        S = initialState();
        render();
      }
    }, DONE_RETURN_MS);
  },
  keep: () => {
    lastActive = Date.now();
    S.modal = null;
  },
  // 아래 보조 기능 막대
  back: () => {
    if (S.sheet) return (S.sheet = null);
    if (S.modal) return (S.modal = null);
    const order = ["attract", "menu", "confirm", "card"];
    const i = order.indexOf(S.screen);
    if (i > 0) S.screen = order[i - 1];
  },
  staff: () => toast("직원을 호출했습니다. 잠시만 기다려 주세요"),
  zoom: () => $("#kiosk").classList.toggle("zoom"),
  low: () => $("#kiosk").classList.toggle("low"),
  contrast: () => $("#kiosk").classList.toggle("contrast"),
  voice: () => toast("음성 안내를 켰습니다"),
};

document.addEventListener("pointerdown", () => (lastActive = Date.now()), true);
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.classList.contains("off")) return;
  actions[el.dataset.act]?.(el.dataset.arg);
  render();
});

setInterval(() => {
  if (S.modal === "coupon") {
    S.couponLeft--;
    if (S.couponLeft <= 0) {
      S.modal = null;
      return render();
    }
    const b = document.querySelector(".cp-ok");
    if (b) b.textContent = `확인(${S.couponLeft})`;
    return;
  }
  if (!TIMED.includes(S.screen) || S.screen === "card") return renderTimer(); // 결제 중에는 시간이 지나도 끊지 않음
  const left = secondsLeft();
  if (left <= 0) {
    S = initialState();
    render();
    toast("이용 시간이 지나 처음 화면으로 돌아갑니다");
    return;
  }
  if (left <= WARN_AT && !S.modal && !S.sheet) {
    S.modal = "timeout";
    render();
  }
  const to = document.querySelector("#to-left");
  if (to) to.textContent = left;
  renderTimer();
}, 1000);

document.title = `${STORE_NAME} 키오스크`;
render();
