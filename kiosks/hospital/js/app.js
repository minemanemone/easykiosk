// 한빛병원 무인접수기 — 실제 병원 기계처럼 "어려운" 키오스크
// 흐름: 시작 → 업무 선택 → 진료과 선택 → 초진/재진 → 의사·시간 선택
//       → 본인 확인(생년월일 6자리) → (검진 권유 창) → 접수 확인 → (알림 신청) → 완료(대기번호)
//
// 일부러 넣은 "어려운" 요소
//   · 한자 병기 진료과 이름 — "정형외과"와 "신경외과"의 차이를 설명하지 않음
//   · 초진 / 재진 구분을 용어로만 물어봄
//   · 오전·오후 시간대가 한 줄에 섞여 있어 잘못 고르기 쉬움  ← 도우미의 "말씀하신 것과 달라요" 거리
//   · 65세 이상 경로 감면을 작은 글씨로만 안내  ← 도우미가 짚어 줄 거리
//   · 종합건강검진 권유 창(끼워 팔기), 모바일 알림 신청(전화번호)
//   · 90초 시간 제한

import { HOSPITAL, DEPTS, DOCTORS, VISIT, DISCOUNTS, findDept, findDoctor, won } from "./depts.js";

const $ = (s) => document.querySelector(s);
const TIME_LIMIT = 90;
const WARN_AT = 20;

const initialState = () => ({
  screen: "attract", // attract | menu | dept | doctor | id | confirm | done
  modal: null, // timeout | checkup | alarm
  deptId: null,
  visit: null,
  doctorId: null,
  slot: null, // "09:30"
  birth: "",
  phone: "",
  discount: "none",
  checkupShown: false,
  waitNo: null,
});
let S = initialState();
let lastActive = Date.now();

const dept = () => (S.deptId ? findDept(S.deptId) : null);
const doctor = () => (S.deptId && S.doctorId ? findDoctor(S.deptId, S.doctorId) : null);
const baseFee = () => (dept()?.fee ?? 0) + (S.visit === "first" ? 2000 : 0); // 초진 진찰료가 더 비쌉니다
const rate = () => DISCOUNTS.find((d) => d.id === S.discount).rate;
const totalFee = () => Math.round((baseFee() * (1 - rate())) / 10) * 10;

// 단색 선 아이콘 (이모지 대신)
const ICON = {"cross": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 3h6v6h6v6h-6v6H9v-6H3V9h6z\"/></svg>", "clip": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\"/><path d=\"M9 4V3h6v1M9 11h6M9 15h4\"/></svg>", "card": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M3 10h18M7 15h3\"/></svg>", "doc": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M7 3h7l5 5v13H7z\"/><path d=\"M14 3v5h5M10 13h6M10 17h6\"/></svg>", "check": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M8 12.5l3 3 5-6\"/></svg>", "phone": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"7\" y=\"3\" width=\"10\" height=\"18\" rx=\"2\"/><path d=\"M11 18h2\"/></svg>", "clock": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/></svg>"};

// ── 화면 ───────────────────────────────────────────
function attractView() {
  return `<div class="attract tap" data-act="start">
      <div class="at-mark">${ICON.cross}</div>
      <div class="at-name">${HOSPITAL.name}</div>
      <div class="at-title">무인접수기</div>
      <div class="at-en">Self Check-in Kiosk</div>
      <div class="at-touch">화면을 터치하여 시작하십시오<small>Touch to begin</small></div>
      <div class="at-note">※ 접수 가능 시간 08:30 ~ 17:30 · 토요일 08:30 ~ 12:30 · 공휴일 휴진</div>
    </div>`;
}

function menuView() {
  const item = (act, ico, name, sub, dim) =>
    `<div class="big tap ${dim ? "dim" : ""}" data-act="${act}"><span class="bg-ico">${ico}</span>
      <span class="bg-name">${name}</span><span class="bg-sub">${sub}</span></div>`;
  return `<div class="page">
      <div class="page-top"><span class="pt-step">1 / 5</span><h2>원하시는 업무를 선택하십시오</h2></div>
      <div class="big-grid">
        ${item("to-dept", ICON.clip, "진료 접수", "오늘 진료를 보러 오셨어요")}
        ${item("counter", ICON.card, "진료비 수납", "진료 후 비용을 내실 때", true)}
        ${item("counter", ICON.doc, "증명서 발급", "진단서·영수증·납입확인서", true)}
      </div>
      <p class="foot-note">※ 수납·증명서는 1층 원무과 창구(2번)를 이용하여 주시기 바랍니다.</p>
    </div>`;
}

function deptView() {
  return `<div class="page">
      <div class="page-top"><span class="pt-step">2 / 5</span><h2>진료받으실 과를 선택하십시오</h2></div>
      <div class="dept-grid" id="dept-grid">${DEPTS.map(
        (d) => `<div class="dept tap ${d.id === S.deptId ? "on" : ""}" data-act="dept" data-arg="${d.id}">
          <div class="dp-name">${d.name}<span class="hanja">${d.hanja}</span></div>
          <div class="dp-desc">${d.desc}</div>
          <div class="dp-fee">진찰료 ${won(d.fee)}</div>
        </div>`,
      ).join("")}</div>
      <div class="visit-row">
        <span class="vr-label">진료 구분</span>
        ${VISIT.map(
          (v) => `<div class="chip tap ${v.id === S.visit ? "on" : ""}" data-act="visit" data-arg="${v.id}">${v.name}</div>`,
        ).join("")}
        <span class="vr-note">${VISIT.find((v) => v.id === S.visit)?.note ?? "초진은 진찰료 2,000원이 추가됩니다"}</span>
      </div>
      <div class="page-foot">
        <div class="btn ghost tap" data-act="home">처음으로</div>
        <div class="btn tap" data-act="to-doctor">다음</div>
      </div>
    </div>`;
}

function doctorView() {
  const list = DOCTORS[S.deptId] ?? [];
  return `<div class="page">
      <div class="page-top"><span class="pt-step">3 / 5</span><h2>${dept().name} · 담당 의사와 시간을 선택하십시오</h2></div>
      <div class="doc-list" id="doc-list">${list
        .map(
          (d) => `<div class="doc">
          <div class="doc-head"><b>${d.name}</b><span>${d.title}</span></div>
          <div class="slots">${d.slots
            .map(
              ([ap, t]) => `<div class="tslot tap ${S.doctorId === d.id && S.slot === t ? "on" : ""}"
                data-act="slot" data-arg="${d.id}|${t}"><span class="ap ${ap}">${ap === "am" ? "오전" : "오후"}</span>${t}</div>`,
            )
            .join("")}</div>
        </div>`,
        )
        .join("")}</div>
      <p class="foot-note">※ 선택하신 시간은 예상 진료 시각이며, 앞 환자 진료에 따라 지연될 수 있습니다.</p>
      <div class="page-foot">
        <div class="btn ghost tap" data-act="to-dept">이전</div>
        <div class="btn tap" data-act="to-id">다음</div>
      </div>
    </div>`;
}

function idView() {
  const cell = (v) => `<span class="cell">${v ?? ""}</span>`;
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "지움", "0", "←"];
  return `<div class="page">
      <div class="page-top"><span class="pt-step">4 / 5</span><h2>본인 확인 — 생년월일 6자리를 입력하십시오</h2></div>
      <div class="id-body">
        <div class="id-label">생년월일 (예: 1951년 3월 7일 → 510307)</div>
        <div class="cells">${[...Array(6)].map((_, i) => cell(S.birth[i])).join("")}</div>
        <div class="keypad">${keys
          .map((k) => `<div class="key tap ${k.length > 1 ? "fn" : ""}" data-act="key" data-arg="${k}">${k}</div>`)
          .join("")}</div>
        <p class="id-note">입력하신 정보는 본인 확인 목적으로만 사용되며 접수 완료 즉시 파기됩니다.</p>
      </div>
      <div class="page-foot">
        <div class="btn ghost tap" data-act="to-doctor">이전</div>
        <div class="btn tap" data-act="to-confirm">확인</div>
      </div>
    </div>`;
}

function confirmView() {
  const row = (k, v) => `<div class="cf-row"><span>${k}</span><b>${v}</b></div>`;
  const d = doctor();
  return `<div class="page">
      <div class="page-top"><span class="pt-step">5 / 5</span><h2>접수 내용을 확인하십시오</h2></div>
      <div class="cf-box">
        ${row("진료과", `${dept().name} (${dept().hanja})`)}
        ${row("담당 의사", `${d.name} ${d.title}`)}
        ${row("예상 진료 시각", `${Number(S.slot.slice(0, 2)) < 12 ? "오전" : "오후"} ${S.slot}`)}
        ${row("진료 구분", VISIT.find((v) => v.id === S.visit).name)}
        ${row("생년월일", `${S.birth.slice(0, 2)}.${S.birth.slice(2, 4)}.${S.birth.slice(4, 6)}`)}
      </div>
      <div class="fee-box">
        <div class="fee-row"><span>진찰료</span><b>${won(baseFee())}</b></div>
        ${rate() ? `<div class="fee-row minus"><span>${DISCOUNTS.find((x) => x.id === S.discount).name}</span><b>-${won(baseFee() - totalFee())}</b></div>` : ""}
        <div class="fee-row total"><span>수납하실 금액</span><b>${won(totalFee())}</b></div>
        <p class="fee-small">※ 65세 이상 어르신과 국가유공자는 진찰료 감면 대상입니다. 해당되시면 아래에서 선택하십시오. (증빙은 창구에서 확인)</p>
        <div class="dc-row">${DISCOUNTS.map(
          (x) => `<div class="chip sm tap ${x.id === S.discount ? "on" : ""}" data-act="discount" data-arg="${x.id}">${x.name}</div>`,
        ).join("")}</div>
      </div>
      <div class="page-foot">
        <div class="btn ghost tap" data-act="to-id">이전</div>
        <div class="btn tap" data-act="finish">접수하기</div>
      </div>
    </div>`;
}

function doneView() {
  return `<div class="page done">
      <div class="dn-ico">${ICON.check}</div>
      <div class="dn-title">접수가 완료되었습니다</div>
      <div class="wait-no">${S.waitNo}</div>
      <div class="dn-sub">${dept().name} 앞 대기 화면에서 번호를 확인해 주십시오.<br />
        영수증과 접수증은 아래 출력구에서 나옵니다.</div>
      <div class="btn tap" data-act="home">처음으로</div>
    </div>`;
}

function modalView() {
  if (S.modal === "checkup") {
    return `<div class="modal">
        <div class="m-ad">EVENT</div>
        <div class="m-title">종합건강검진, 이번 달까지 20% 할인</div>
        <div class="m-sub">진료 접수와 함께 신청하시면 검진 상담 예약이 바로 잡힙니다.<br />
          <b>프리미엄 검진 450,000원 → 360,000원</b></div>
        <div class="btn tap" data-act="checkup-yes">검진도 함께 신청하기</div>
        <div class="m-skip tap" data-act="checkup-no">괜찮습니다, 진료만 접수할게요</div>
      </div>`;
  }
  if (S.modal === "alarm") {
    return `<div class="modal">
        <div class="m-ico">${ICON.phone}</div>
        <div class="m-title">진료 순서 알림을 받으시겠습니까?</div>
        <div class="m-sub">휴대폰 번호를 남기시면 순서가 가까워질 때 문자로 알려 드립니다.</div>
        <div class="ph-box">010 - <span class="ph">${S.phone.padEnd(8, "·")}</span></div>
        <div class="keypad sm">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "지움", "0", "←"]
          .map((k) => `<div class="key tap ${k.length > 1 ? "fn" : ""}" data-act="pkey" data-arg="${k}">${k}</div>`)
          .join("")}</div>
        <div class="btn tap ${S.phone.length === 8 ? "" : "off"}" data-act="alarm-yes">알림 신청하기</div>
        <div class="m-skip tap" data-act="alarm-no">신청 안 함</div>
      </div>`;
  }
  if (S.modal === "timeout") {
    return `<div class="modal">
        <div class="m-ico">${ICON.clock}</div>
        <div class="m-title">이용 시간이 <b id="to-left">${secondsLeft()}</b>초 남았습니다</div>
        <div class="m-sub">계속 이용하시겠습니까?<br />시간이 지나면 입력하신 내용이 삭제됩니다.</div>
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
  const keep = ["#dept-grid", "#doc-list"].map((s) => [s, $(s)?.scrollTop ?? 0]);
  $("#kiosk").dataset.screen = S.screen;
  const views = { attract: attractView, menu: menuView, dept: deptView, doctor: doctorView, id: idView, confirm: confirmView, done: doneView };
  $("#screen").innerHTML = views[S.screen]();
  const modal = modalView();
  $("#modal").innerHTML = modal;
  $("#modal").hidden = !modal;
  keep.forEach(([s, top]) => $(s) && ($(s).scrollTop = top));
  renderTimer();
}

const TIMED = ["menu", "dept", "doctor", "id", "confirm"];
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
  start: () => (S.screen = "menu"),
  home: () => (S = initialState()),
  counter: () => toast("1층 원무과 창구(2번)를 이용하여 주십시오"),
  "to-dept": () => (S.screen = "dept"),
  dept: (a) => {
    if (S.deptId !== a) Object.assign(S, { doctorId: null, slot: null });
    S.deptId = a;
  },
  visit: (a) => (S.visit = a),
  "to-doctor": () => {
    if (!S.deptId) return toast("진료받으실 과를 선택해 주십시오");
    if (!S.visit) return toast("초진인지 재진인지 선택해 주십시오");
    S.screen = "doctor";
  },
  slot: (a) => {
    const [id, t] = a.split("|");
    Object.assign(S, { doctorId: id, slot: t });
  },
  "to-id": () => {
    if (!S.slot) return toast("담당 의사와 시간을 선택해 주십시오");
    S.screen = "id";
  },
  key: (a) => {
    if (a === "←") S.birth = S.birth.slice(0, -1);
    else if (a === "지움") S.birth = "";
    else if (S.birth.length < 6) S.birth += a;
  },
  pkey: (a) => {
    if (a === "←") S.phone = S.phone.slice(0, -1);
    else if (a === "지움") S.phone = "";
    else if (S.phone.length < 8) S.phone += a;
  },
  "to-confirm": () => {
    if (S.birth.length !== 6) return toast("생년월일 6자리를 모두 입력해 주십시오");
    S.screen = "confirm";
    // 확인 화면에 처음 들어올 때 한 번만 검진 권유 창을 띄웁니다 (실제 기계와 같게)
    if (!S.checkupShown) {
      S.checkupShown = true;
      S.modal = "checkup";
    }
  },
  "checkup-yes": () => {
    S.modal = null;
    toast("검진 상담 예약이 함께 접수되었습니다");
  },
  "checkup-no": () => (S.modal = null),
  discount: (a) => {
    S.discount = a;
    if (a !== "none") toast("진찰료가 감면되었습니다");
  },
  finish: () => (S.modal = "alarm"),
  "alarm-yes": () => {
    if (S.phone.length !== 8) return;
    toast("진료 순서 알림이 신청되었습니다");
    actions["alarm-no"]();
  },
  "alarm-no": () => {
    S.modal = null;
    S.screen = "done";
    S.waitNo = `${dept().name.slice(0, 2)} ${Math.floor(12 + Math.random() * 60)}번`;
    const no = S.waitNo;
    setTimeout(() => {
      if (S.screen === "done" && S.waitNo === no) {
        S = initialState();
        render();
      }
    }, 15000);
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
  if (!TIMED.includes(S.screen)) return renderTimer();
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
