// 화면 읽기 v1 — 처음 보는 웹 키오스크에서 "누를 수 있는 것"과 "보이는 글자"를 찾아 정리합니다.
// 키오스크 쪽에 아무 표시가 없어도 동작해야 합니다. (data-* 속성 등에 의존하지 않기)
// 결과: { state: AI에게 보낼 화면 요약, elements: Map(id → 실제 DOM 요소) }
(() => {
  const EK = (globalThis.EK ??= {});
  const HOST_ID = "easykiosk-helper-host"; // overlay.js 가 만드는 우리 오버레이

  const CLICKABLE_SELECTOR = [
    "button", "a[href]", "input:not([type=hidden])", "select", "textarea", "summary",
    "[role=button]", "[role=link]", "[role=tab]", "[role=menuitem]", "[role=option]",
    "[role=radio]", "[role=checkbox]", "[onclick]", "[tabindex]:not([tabindex='-1'])",
  ].join(",");
  const SELECTED_CLASS_RE = /(^|[-_\s])(selected|active|checked|current|on)($|[-_\s])/i;
  const MAX_BUTTONS = 80;
  const MAX_TEXT = 1500;

  const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();
  const isOurs = (el) => el.id === HOST_ID || el.closest?.(`#${HOST_ID}`);

  /** 이 요소 자체가 "누르는 곳"인가? (부모에게서 물려받은 손가락 커서는 제외) */
  function isClickable(el) {
    if (el.matches(CLICKABLE_SELECTOR)) return true;
    if (getComputedStyle(el).cursor !== "pointer") return false;
    const parent = el.parentElement;
    return !parent || getComputedStyle(parent).cursor !== "pointer";
  }
  EK.isClickable = isClickable;

  /** 요소나 그 조상 중에 누를 수 있는 것이 있으면 그 요소를 돌려줌 (헛터치 판단용) */
  EK.findClickableAncestor = (el) => {
    for (let cur = el; cur && cur !== document.body; cur = cur.parentElement) {
      if (isClickable(cur)) return cur;
    }
    return null;
  };

  function inViewport(r) {
    return r.width > 4 && r.height > 4 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  }

  /** 팝업 등에 가려지지 않고 실제로 눌리는지 — 몇 개 지점을 찍어 봅니다. */
  function isReachable(el, r) {
    const points = [
      [r.left + r.width / 2, r.top + r.height / 2],
      [r.left + r.width * 0.25, r.top + r.height * 0.25],
      [r.left + r.width * 0.75, r.top + r.height * 0.75],
    ];
    return points.some(([x, y]) => {
      // 우리 고양이·말풍선은 건너뛰고 그 아래에 있는 키오스크 요소를 봅니다.
      // (고양이 밑에 있다고 "누를 수 있음"으로 치면, 팝업 뒤 버튼이 섞이고 고양이가 움직일 때마다 화면이 바뀐 것처럼 보임)
      const hits = document.elementsFromPoint(Math.min(Math.max(x, 0), innerWidth - 1), Math.min(Math.max(y, 0), innerHeight - 1));
      const hit = hits.find((h) => !isOurs(h));
      return hit && el.contains(hit);
    });
  }

  function labelOf(el) {
    const labelledBy = el.getAttribute("aria-labelledby");
    const aria = el.getAttribute("aria-label") || (labelledBy && clean(document.getElementById(labelledBy)?.innerText));
    if (aria) return clean(aria).slice(0, 60);
    let text = clean(el.innerText || el.value);
    if (!text) text = el.querySelector("img[alt]")?.alt || el.getAttribute("alt") || el.title || el.placeholder || "";
    return clean(text).slice(0, 60) || "(글자 없는 버튼)";
  }

  /** 컨테이너 안에서 버튼이 아닌 부분의 글자 (예: 장바구니 줄의 메뉴 이름) */
  function nonButtonText(container) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    let out = "";
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const p = node.parentElement;
      if (p && !EK.findClickableAncestor(p)) out += ` ${node.textContent}`;
    }
    return clean(out);
  }

  /** "+", "삭제"(여러 개) 처럼 버튼 글자만으로는 무슨 버튼인지 모를 때, 주변 글자를 찾아 줍니다. */
  function contextOf(el) {
    let cur = el.parentElement;
    for (let depth = 0; cur && cur !== document.body && depth < 5; depth++, cur = cur.parentElement) {
      if (/[가-힣a-zA-Z]{2}/.test(nonButtonText(cur))) return clean(cur.innerText).slice(0, 60);
    }
    return undefined;
  }
  const needsContext = (label, duplicated) => duplicated || !/[가-힣a-zA-Z]{2}/.test(label);

  function isSelected(el) {
    return (
      el.getAttribute("aria-pressed") === "true" ||
      el.getAttribute("aria-selected") === "true" ||
      el.getAttribute("aria-checked") === "true" ||
      el.checked === true ||
      SELECTED_CLASS_RE.test(el.className?.baseVal ?? el.className ?? "")
    );
  }

  function whereOf(r) {
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const v = cy < innerHeight / 3 ? "위쪽" : cy > (innerHeight * 2) / 3 ? "아래쪽" : "가운데";
    const h = cx < innerWidth / 3 ? "왼쪽" : cx > (innerWidth * 2) / 3 ? "오른쪽" : "가운데";
    if (v === "가운데" && h === "가운데") return "화면 가운데";
    if (h === "가운데") return `화면 ${v}`;
    if (v === "가운데") return `화면 ${h}`;
    return `화면 ${v} ${h}`;
  }

  /** 화면 위에 떠 있는 창(팝업) 찾기 */
  function findPopup() {
    const dialog = [...document.querySelectorAll("dialog[open], [role=dialog], [aria-modal=true]")].find(
      (d) => !isOurs(d) && d.checkVisibility(),
    );
    if (dialog) return dialog;
    // 화면 가운데를 덮고 있는 큰 fixed/absolute 레이어
    let cur = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    const minArea = innerWidth * innerHeight * 0.3;
    for (; cur && cur !== document.body; cur = cur.parentElement) {
      const pos = getComputedStyle(cur).position;
      if ((pos === "fixed" || pos === "absolute") && !isOurs(cur)) {
        const r = cur.getBoundingClientRect();
        if (r.width * r.height >= minArea) return cur;
      }
    }
    return null;
  }

  /** 보이는 글자를 순서대로 모으기 (우리 오버레이·숨은 글자 제외) */
  function visibleText(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    const lines = [];
    let total = 0;
    for (let node = walker.nextNode(); node && total < MAX_TEXT; node = walker.nextNode()) {
      const t = clean(node.textContent);
      const parent = node.parentElement;
      if (!t || seen.has(t) || !parent || isOurs(parent)) continue;
      if (["SCRIPT", "STYLE", "NOSCRIPT"].includes(parent.tagName) || !parent.checkVisibility()) continue;
      if (!inViewport(parent.getBoundingClientRect())) continue;
      seen.add(t);
      lines.push(t);
      total += t.length + 3;
    }
    return lines.join(" | ").slice(0, MAX_TEXT);
  }

  EK.readScreen = function readScreen() {
    const candidates = [...document.body.querySelectorAll("*")].filter((el) => !isOurs(el) && isClickable(el));

    const elements = new Map();
    const buttons = [];
    let covered = 0;
    for (const el of candidates) {
      if (buttons.length >= MAX_BUTTONS) break;
      const r = el.getBoundingClientRect();
      if (!inViewport(r) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      if (!isReachable(el, r)) {
        covered++;
        continue;
      }
      const id = `b${buttons.length + 1}`;
      const label = labelOf(el);
      const disabled = el.disabled === true || el.getAttribute("aria-disabled") === "true";
      buttons.push({
        id,
        label,
        where: whereOf(r),
        ...(isSelected(el) && { selected: true }),
        ...(disabled && { disabled: true }),
      });
      elements.set(id, el);
    }

    const labelCount = new Map();
    for (const b of buttons) labelCount.set(b.label, (labelCount.get(b.label) ?? 0) + 1);
    for (const b of buttons) {
      if (!needsContext(b.label, labelCount.get(b.label) > 1)) continue;
      const context = contextOf(elements.get(b.id));
      if (context) b.context = context;
    }

    // 뒤쪽 버튼이 가려져 있을 때만 "팝업이 떠 있다"고 판단 (화면 전체가 fixed 인 앱 오판 방지)
    const popupEl = covered > 0 ? findPopup() : null;
    const heading = [...document.querySelectorAll("h1, h2, h3, [role=heading]")].find(
      (h) => !isOurs(h) && h.checkVisibility() && inViewport(h.getBoundingClientRect()),
    );

    const state = {
      title: clean(document.title),
      heading: heading ? clean(heading.innerText).slice(0, 60) : undefined,
      popup: Boolean(popupEl),
      text: visibleText(popupEl ?? document.body),
      buttons,
    };
    EK.lastScreen = { state, elements };
    return EK.lastScreen;
  };
})();
