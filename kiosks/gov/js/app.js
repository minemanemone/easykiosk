// 한빛시청 무인민원발급기 — 실제 행정복지센터 기계처럼 "어려운" 키오스크
// 흐름: 시작 → 증명서 선택 → 개인정보 동의 → 주민등록번호 입력 → 지문 인증
//       → 발급 선택사항(통수·주민번호 표기·과거주소·용도) → 수수료 결제 → 출력 → 완료
//
// 일부러 넣은 "어려운" 요소 (어르신이 실제로 막히는 지점)
//   · 한자 병기와 행정 용어 ("등본"과 "초본"의 차이를 설명하지 않음)
//   · 작은 글씨 개인정보 동의서 + 전체 동의 체크
//   · 주민등록번호 13자리 입력, 지문 첫 인증 실패
//   · 뜻을 알기 어려운 발급 선택사항(주민등록번호 표기, 과거 주소 변동 포함 등)이 모두 필수
//   · 65세 이상 수수료 면제를 작은 글씨로만 안내  ← 도우미가 짚어 줄 거리
//   · 60초 시간 제한

import { ICON } from "./docs.js";
import {
  AGENCY, CATEGORIES, DOCS, RRN_OPTIONS, PAST_OPTIONS, MEMBER_OPTIONS, PERIODS, PURPOSES,
  MAX_COPIES, EXEMPTIONS, PAY_METHODS, findDoc, won,
} from "./docs.js";

const $ = (s) => document.querySelector(s);
const TIME_LIMIT = 60; // 초 (실제 기계도 짧습니다)
const WARN_AT = 15;

const AGREE_TERMS = [
  { id: "a", req: true, name: "고유식별정보(주민등록번호) 수집·이용 동의", body: "민원사무처리에 관한 법률 시행령 제3조에 따라 신청인의 주민등록번호를 수집하며, 발급 이력은 3년간 보관 후 파기합니다." },
  { id: "b", req: true, name: "생체정보(지문) 수집·이용 동의", body: "본인 확인을 위하여 지문 정보를 수집하며, 대조 즉시 파기합니다. 동의하지 않을 경우 창구를 이용하셔야 합니다." },
  { id: "c", req: false, name: "행정정보 공동이용 동의 (선택)", body: "전자정부법 제36조에 따라 담당 기관이 보유한 행정정보를 공동이용하는 것에 동의합니다." },
];

const initialState = () => ({
  screen: "attract", // attract | list | agree | id | finger | detail | pay | printing | done
  modal: null, // timeout | selfonly | paying
  cat: "resident",
  docId: null,
  agreed: [], // 동의한 항목 id
  rrn: "", // 주민등록번호 13자리
  fingerTries: 0,
  d: { copies: 1, rrnShow: null, past: null, members: null, purpose: null, period: null },
  exempt: "none",
  payMethod: null,
  payLeft: 0,
  issueNo: null,
});
let S = initialState();
let lastActive = Date.now();

// ── 계산 ───────────────────────────────────────────
const doc = () => (S.docId ? findDoc(S.docId) : null);
const baseFee = () => (doc()?.fee ?? 0) * S.d.copies;
const totalFee = () => (S.exempt === "none" ? baseFee() : 0);

/** 지금 증명서에서 아직 고르지 않은 필수 선택사항 */
function missingOpts() {
  const o = doc().opts;
  const miss = [];
  if (o.rrn && !S.d.rrnShow) miss.push("주민등록번호 표기");
  if (o.past && !S.d.past) miss.push("과거의 주소 변동 사항");
  if (o.members && !S.d.members) miss.push("세대원 표기");
  if (o.purpose && !S.d.purpose) miss.push("용도");
  if (o.period && !S.d.period) miss.push("조회 기간");
  return miss;
}
const agreeOk = () => AGREE_TERMS.filter((t) => t.req).every((t) => S.agreed.includes(t.id));

// ── 화면 ───────────────────────────────────────────
function attractView() {
  return `<div class="attract tap" data-act="start">
      <div class="emblem">${ICON.gov}</div>
      <div class="at-agency">${AGENCY.name}</div>
      <div class="at-title">무인민원발급기</div>
      <div class="at-en">Civil Service Issuing Machine</div>
      <div class="at-touch">화면을 터치하여 시작하십시오<small>Touch the screen to begin</small></div>
      <div class="at-langs">${[["ko", "한국어"], ["en", "English"], ["zh", "中文"], ["vi", "Tiếng Việt"]]
        .map(([k, t]) => `<span class="lg tap ${k === "ko" ? "on" : ""}" data-act="lang" data-arg="${k}">${t}</span>`)
        .join("")}</div>
      <div class="at-note">※ 발급 가능 시간 06:00 ~ 23:00 · 신분 확인을 위해 지문 인증이 필요합니다</div>
    </div>`;
}

function listView() {
  const items = DOCS.filter((d) => d.cat === S.cat);
  return `<div class="page">
      <div class="page-top"><span class="pt-step">1 / 5</span><h2>발급받으실 민원 서류를 선택하십시오</h2></div>
      <div class="list-body">
        <nav class="side">${CATEGORIES.map(
          (c) => `<div class="side-item tap ${c.id === S.cat ? "on" : ""}" data-act="cat" data-arg="${c.id}">
            <span class="si-ico">${c.icon}</span>${c.name}</div>`,
        ).join("")}</nav>
        <section class="docs" id="docs">${items
          .map(
            (d) => `<div class="doc tap" data-act="pick" data-arg="${d.id}">
              ${d.popular ? `<span class="badge">많이 찾는 민원</span>` : ""}
              <div class="doc-name">${d.name}${d.hanja ? `<span class="hanja">${d.hanja}</span>` : ""}</div>
              <div class="doc-desc">${d.desc}</div>
              <div class="doc-foot"><span class="fee">수수료 ${won(d.fee)}</span>${
                d.selfOnly ? `<span class="self-only">본인만 발급</span>` : ""
              }</div>
            </div>`,
          )
          .join("")}</section>
      </div>
      <div class="page-foot"><div class="btn ghost tap" data-act="home">처음으로</div></div>
    </div>`;
}

function agreeView() {
  const all = AGREE_TERMS.every((t) => S.agreed.includes(t.id));
  const box = (on) => `<span class="cb ${on ? "on" : ""}">${on ? ICON.check : ""}</span>`;
  return `<div class="page">
      <div class="page-top"><span class="pt-step">2 / 5</span><h2>개인정보 수집·이용에 동의하십니까?</h2></div>
      <div class="agree-body" id="agree-body">
        <div class="ag-all tap" data-act="agree-all">${box(all)}<b>위 내용을 모두 확인하였으며 전체 동의합니다</b></div>
        ${AGREE_TERMS.map(
          (t) => `<div class="ag-item">
            <div class="ag-head tap" data-act="agree" data-arg="${t.id}">${box(S.agreed.includes(t.id))}
              <span class="ag-name">${t.name}</span>
              <span class="ag-req ${t.req ? "must" : ""}">${t.req ? "[필수]" : "[선택]"}</span></div>
            <p class="ag-body">${t.body}</p>
          </div>`,
        ).join("")}
        <p class="ag-law">「개인정보 보호법」 제15조·제24조 및 「전자정부법」 제36조에 근거하여 수집하며, 동의를 거부할 권리가 있으나 필수 항목에 동의하지 않으시면 무인발급기를 이용할 수 없습니다.</p>
      </div>
      <div class="page-foot">
        <div class="btn ghost tap" data-act="back-list">이전</div>
        <div class="btn tap ${agreeOk() ? "" : "off"}" data-act="to-id">다음</div>
      </div>
    </div>`;
}

const PAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "지움", "0", "←"];
function idView() {
  const front = S.rrn.slice(0, 6).padEnd(6, "·");
  const back = S.rrn.length <= 6 ? "·······" : "*".repeat(S.rrn.length - 6).padEnd(7, "·");
  return `<div class="page">
      <div class="page-top"><span class="pt-step">3 / 5</span><h2>주민등록번호를 입력하십시오</h2></div>
      <div class="id-body">
        <div class="rrn">${front}<span class="dash">-</span>${back}</div>
        <div class="rrn-hint">13자리를 모두 입력하시면 다음 단계로 넘어갑니다. 뒷자리는 보안을 위해 표시되지 않습니다.</div>
        <div class="pad">${PAD_KEYS.map(
          (k) => `<div class="key tap ${k.length > 1 ? "fn" : ""}" data-act="key" data-arg="${k}">${k}</div>`,
        ).join("")}</div>
      </div>
      <div class="page-foot">
        <div class="btn ghost tap" data-act="back-agree">이전</div>
        <div class="btn tap ${S.rrn.length === 13 ? "" : "off"}" data-act="to-finger">다음</div>
      </div>
    </div>`;
}

function fingerView() {
  const failed = S.fingerTries > 0;
  return `<div class="page">
      <div class="page-top"><span class="pt-step">4 / 5</span><h2>본인 확인을 위해 지문을 인증하십시오</h2></div>
      <div class="finger-body">
        <div class="fp ${failed ? "fail" : ""}">${ICON.hand}</div>
        <div class="fp-guide">${
          failed
            ? `<b class="fp-err">지문이 인식되지 않았습니다.</b><br />손가락을 떼지 말고 3초간 그대로 올려 주십시오.`
            : `오른손 엄지손가락을 아래 지문 인식기에 올려 주십시오.`
        }</div>
        <div class="fp-reader tap" data-act="scan">
          <div class="fp-ring"></div>지문 인식기<small>손가락을 올린 뒤 이 영역을 누르십시오 (시연용)</small>
        </div>
        <div class="fp-note">※ 지문 인증이 3회 실패하면 창구를 이용하셔야 합니다. 현재 ${S.fingerTries}회 실패</div>
      </div>
      <div class="page-foot"><div class="btn ghost tap" data-act="back-id">이전</div></div>
    </div>`;
}

const chips = (act, list, cur, cls = "two") =>
  `<div class="chips ${cls}">${list
    .map(
      (o) => `<div class="chip tap ${cur === o.id ? "on" : ""}" data-act="${act}" data-arg="${o.id}">${o.name}${
        o.note ? `<small>${o.note}</small>` : ""
      }</div>`,
    )
    .join("")}</div>`;

function detailView() {
  const m = doc();
  const o = m.opts;
  const req = `<em class="req">필수</em>`;
  let body = `<div class="og row"><div class="og-t">발급 통수 ${req}</div>
      <div class="stepper"><span class="q tap" data-act="copies" data-arg="-1">−</span><b>${S.d.copies}통</b><span class="q tap" data-act="copies" data-arg="1">+</span></div></div>`;
  if (o.rrn) {
    body += `<div class="og"><div class="og-t">주민등록번호 표기 방법 ${req}
      <span class="hint">제출처에서 요구하지 않으면 비공개를 권장합니다</span></div>${chips("rrnShow", RRN_OPTIONS, S.d.rrnShow)}</div>`;
  }
  if (o.past) {
    body += `<div class="og"><div class="og-t">과거의 주소 변동 사항 ${req}
      <span class="hint">이전에 살던 주소를 함께 표기할지 여부입니다</span></div>${chips("past", PAST_OPTIONS, S.d.past)}</div>`;
  }
  if (o.members) {
    body += `<div class="og"><div class="og-t">세대원 표기 ${req}</div>${chips("members", MEMBER_OPTIONS, S.d.members)}</div>`;
  }
  if (o.period) {
    body += `<div class="og"><div class="og-t">조회 기간 ${req}</div>${chips("period", PERIODS, S.d.period, "four")}</div>`;
  }
  if (o.purpose) {
    body += `<div class="og"><div class="og-t">용도(제출처) ${req}</div>${chips("purpose", PURPOSES, S.d.purpose, "four")}</div>`;
  }

  const miss = missingOpts();
  return `<div class="page">
      <div class="page-top"><span class="pt-step">5 / 5</span><h2>발급 내용을 선택하십시오</h2></div>
      <div class="detail-head">
        <div class="dh-name">${m.name}${m.hanja ? `<span class="hanja">${m.hanja}</span>` : ""}</div>
        <div class="dh-fee">통당 수수료 ${won(m.fee)}</div>
      </div>
      <div class="detail-body" id="detail-body">${body}</div>
      <div class="page-foot">
        <div class="btn ghost tap" data-act="back-list">이전</div>
        <div class="sum">합계 <b>${won(baseFee())}</b></div>
        <div class="btn tap ${miss.length ? "off" : ""}" data-act="to-pay">다음</div>
      </div>
    </div>`;
}

function payView() {
  const free = totalFee() === 0;
  return `<div class="page">
      <div class="page-top"><h2>수수료를 결제하십시오</h2></div>
      <div class="pay-body">
        <table class="bill">
          <tr><th>민원 서류</th><td>${doc().name}</td></tr>
          <tr><th>발급 통수</th><td>${S.d.copies}통</td></tr>
          <tr><th>통당 수수료</th><td>${won(doc().fee)}</td></tr>
          ${S.exempt !== "none" ? `<tr class="exempt-row"><th>감면 적용</th><td>${EXEMPTIONS.find((e) => e.id === S.exempt).name} · 전액 면제</td></tr>` : ""}
          <tr class="total"><th>납부할 금액</th><td>${won(totalFee())}</td></tr>
        </table>
        <div class="exempt">
          <span class="ex-t">수수료 감면 대상 선택</span>
          ${EXEMPTIONS.map(
            (e) => `<span class="ex tap ${S.exempt === e.id ? "on" : ""}" data-act="exempt" data-arg="${e.id}">${e.name}</span>`,
          ).join("")}
          <p class="ex-note">※ 65세 이상 어르신, 기초생활수급자, 국가유공자는 「지방자치단체 수수료 징수조례」에 따라 수수료가 면제됩니다. 해당하시는 분은 위에서 선택하십시오.</p>
        </div>
        ${
          free
            ? `<div class="free-msg">납부할 수수료가 없습니다. 아래 <b>발급하기</b>를 누르십시오.</div>
               <div class="btn big tap" data-act="issue">발급하기</div>`
            : `<div class="pay-grid">${PAY_METHODS.map(
                (p) => `<div class="pm tap" data-act="pay" data-arg="${p.id}"><span class="pm-ico">${p.emoji}</span>${p.name}</div>`,
              ).join("")}</div>
               <div class="pay-note">※ 현금은 1,000원권만 사용 가능하며 거스름돈은 동전으로 반환됩니다.</div>`
        }
      </div>
      <div class="page-foot"><div class="btn ghost tap" data-act="back-detail">이전</div></div>
    </div>`;
}

function printingView() {
  return `<div class="center">
      <div class="print-ico">${ICON.print}</div>
      <div class="c-title">증명서를 출력하고 있습니다</div>
      <div class="c-sub">용지를 당기지 마시고 잠시 기다려 주십시오</div>
      <div class="bar"><i></i></div>
    </div>`;
}

function doneView() {
  return `<div class="center">
      <div class="done-ok">${ICON.check}</div>
      <div class="c-title">발급이 완료되었습니다</div>
      <div class="ticket"><small>발급번호</small><b>${S.issueNo}</b></div>
      <div class="c-sub">아래 배출구에서 증명서 ${S.d.copies}통을 가져가십시오.<br />증명서와 함께 영수증이 출력됩니다.</div>
      <div class="c-note">※ 출력된 증명서를 두고 가시면 개인정보가 노출될 수 있습니다. 반드시 확인하고 가져가십시오.</div>
      <div class="btn tap" data-act="home">처음으로</div>
    </div>`;
}

function modalView() {
  if (S.modal === "selfonly") {
    return `<div class="modal">
        <div class="m-ico">${ICON.warn}</div>
        <div class="m-title">본인만 발급받을 수 있는 민원입니다</div>
        <div class="m-sub">${doc().name}은(는) 대리 발급이 불가능합니다.<br />본인 확인(지문 인증) 후 발급이 진행됩니다.</div>
        <div class="btn tap" data-act="selfonly-ok">확인했습니다</div>
      </div>`;
  }
  if (S.modal === "paying") {
    const msg = S.payMethod === "card" ? "카드를 아래 투입구에 꽂아 주십시오" : "지폐를 아래 투입구에 넣어 주십시오";
    return `<div class="modal">
        <div class="m-ico pulse">${S.payMethod === "card" ? ICON.card : ICON.coin}</div>
        <div class="m-title">${msg}</div>
        <div class="m-sub">결제 대기 중 … <b>${S.payLeft}</b>초</div>
        <div class="btn ghost tap" data-act="cancel-pay">결제 취소</div>
      </div>`;
  }
  if (S.modal === "timeout") {
    return `<div class="modal">
        <div class="m-ico">${ICON.clock}</div>
        <div class="m-title">이용 시간이 <b id="to-left">${secondsLeft()}</b>초 남았습니다</div>
        <div class="m-sub">계속 이용하시겠습니까?<br />시간이 지나면 입력한 내용이 삭제되고 처음 화면으로 돌아갑니다.</div>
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
  const keep = ["#docs", "#detail-body", "#agree-body"].map((s) => [s, $(s)?.scrollTop ?? 0]);
  $("#kiosk").dataset.screen = S.screen;
  const views = {
    attract: attractView, list: listView, agree: agreeView, id: idView,
    finger: fingerView, detail: detailView, pay: payView, printing: printingView, done: doneView,
  };
  $("#screen").innerHTML = views[S.screen]();
  const modal = modalView();
  $("#modal").innerHTML = modal;
  $("#modal").hidden = !modal;
  keep.forEach(([s, top]) => $(s) && ($(s).scrollTop = top));
  renderTimer();
}

const TIMED = ["list", "agree", "id", "finger", "detail", "pay"];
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
  start: () => (S.screen = "list"),
  lang: (a) => {
    if (a !== "ko") toast("현재 한국어만 제공합니다 · Korean only");
  },
  home: () => {
    S = initialState();
  },
  cat: (a) => (S.cat = a),
  pick: (a) => {
    S.docId = a;
    S.d = { copies: 1, rrnShow: null, past: null, members: null, purpose: null, period: null };
    if (findDoc(a).selfOnly) S.modal = "selfonly";
    else S.screen = "agree";
  },
  "selfonly-ok": () => {
    S.modal = null;
    S.screen = "agree";
  },
  agree: (a) => {
    const i = S.agreed.indexOf(a);
    if (i >= 0) S.agreed.splice(i, 1);
    else S.agreed.push(a);
  },
  "agree-all": () => {
    S.agreed = S.agreed.length === AGREE_TERMS.length ? [] : AGREE_TERMS.map((t) => t.id);
  },
  "to-id": () => {
    if (!agreeOk()) return toast("필수 항목에 동의해 주십시오");
    S.screen = "id";
  },
  "back-list": () => (S.screen = "list"),
  "back-agree": () => (S.screen = "agree"),
  "back-id": () => (S.screen = "id"),
  "back-detail": () => (S.screen = "detail"),
  key: (a) => {
    if (a === "←") S.rrn = S.rrn.slice(0, -1);
    else if (a === "지움") S.rrn = "";
    else if (S.rrn.length < 13) S.rrn += a;
  },
  "to-finger": () => {
    if (S.rrn.length !== 13) return toast("주민등록번호 13자리를 모두 입력해 주십시오");
    S.fingerTries = 0;
    S.screen = "finger";
  },
  // 실제 기계처럼 첫 인증은 실패합니다 (손가락을 너무 빨리 뗀 경우)
  scan: () => {
    if (S.fingerTries === 0) {
      S.fingerTries = 1;
      return;
    }
    toast("본인 확인이 완료되었습니다");
    S.screen = "detail";
  },
  copies: (a) => (S.d.copies = Math.max(1, Math.min(MAX_COPIES, S.d.copies + Number(a)))),
  rrnShow: (a) => (S.d.rrnShow = a),
  past: (a) => (S.d.past = a),
  members: (a) => (S.d.members = a),
  period: (a) => (S.d.period = a),
  purpose: (a) => (S.d.purpose = a),
  "to-pay": () => {
    const miss = missingOpts();
    if (miss.length) return toast(`${miss[0]}을(를) 선택해 주십시오`);
    S.screen = "pay";
  },
  exempt: (a) => {
    S.exempt = a;
    if (a !== "none") toast("수수료가 면제되었습니다");
  },
  pay: (a) => {
    S.payMethod = a;
    S.payLeft = 30;
    S.modal = "paying";
    setTimeout(() => {
      if (S.modal !== "paying" || S.payMethod !== a) return; // 그 사이 취소한 경우
      S.modal = null;
      actions.issue();
      render();
    }, 3500);
  },
  "cancel-pay": () => Object.assign(S, { modal: null, payMethod: null }),
  issue: () => {
    S.screen = "printing";
    S.issueNo = `${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`;
    const no = S.issueNo;
    setTimeout(() => {
      if (S.issueNo !== no) return;
      S.screen = "done";
      render();
      setTimeout(() => {
        if (S.screen === "done" && S.issueNo === no) {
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
  if (!el) return;
  actions[el.dataset.act]?.(el.dataset.arg);
  render();
});

// 1초마다: 남은 시간 표시, 시간 제한, 결제 대기 시간
setInterval(() => {
  if (S.modal === "paying" && S.payLeft > 0) {
    S.payLeft--;
    const b = document.querySelector(".modal .m-sub b");
    if (b) b.textContent = S.payLeft;
  }
  if (!TIMED.includes(S.screen) || S.modal === "paying") return renderTimer();
  const left = secondsLeft();
  if (left <= 0) {
    S = initialState();
    render();
    toast("이용 시간이 초과되어 처음 화면으로 돌아갑니다");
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

render();
