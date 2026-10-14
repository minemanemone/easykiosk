// 보조 도구 본체 — 화면 읽기 + 음성 + AI 안내 + 하이라이트 + 막힘 감지 + 대신 누르기
// 다른 content/*.js 파일보다 마지막에 실행되어야 합니다. (manifest.json 의 순서)
(() => {
  const EK = (globalThis.EK ??= {});
  if (EK.started) return; // 툴바 버튼으로 두 번 주입되는 경우 대비
  EK.started = true;

  const { overlay, voice } = EK;

  // 막힘 감지 기준 — 10회차에 사용성 테스트 결과를 보고 조정
  const IDLE_MS = 20_000; // 이 시간 동안 아무것도 안 누르면
  const MISSTAP_COUNT = 3; // 버튼이 아닌 곳을 이만큼 누르면 (MISSTAP_WINDOW_MS 안에)
  const MISSTAP_WINDOW_MS = 10_000;
  const REPEAT_COUNT = 3; // 이전·취소 같은 버튼을 이만큼 누르면 (REPEAT_WINDOW_MS 안에)
  const REPEAT_WINDOW_MS = 30_000;
  const STUCK_COOLDOWN_MS = 30_000; // 도움 제안 후 이 시간 동안은 다시 말 걸지 않음
  const BACK_LABEL_RE = /이전|뒤로|취소|닫기|처음/;
  // 대신 누르기를 절대 하지 않을 버튼 (AI가 제안하더라도 한 번 더 막음)
  const RISKY_LABEL_RE = /결제|삭제|비우기|확정|주문\s*하기|주문\s*완료|전체\s*취소/;

  const history = []; // 최근 대화 { user, assistant }
  let busy = false;

  // ── 질문 → AI → 안내 ─────────────────────────────
  async function ask(question, trigger = "voice") {
    if (busy) return;
    busy = true;
    overlay.setStatus("thinking");
    overlay.say("잠시만요…", { user: trigger === "voice" ? question : "" });

    const { state, elements } = EK.readScreen();
    let reply;
    try {
      reply = await chrome.runtime.sendMessage({ type: "assist", body: { question, trigger, screenState: state, history } });
    } catch (err) {
      console.warn("[이지키오스크] 서버 요청 실패", err);
    }
    if (!reply?.speech) reply = { speech: "연결이 원활하지 않아요. 잠시 후 다시 말씀해 주세요.", highlight: [], offer_click: null };

    history.push({ user: trigger === "voice" ? question : `(${trigger})`, assistant: reply.speech });
    if (history.length > 4) history.shift();

    overlay.highlight((reply.highlight ?? []).map((id) => elements.get(id)).filter(Boolean));
    overlay.say(reply.speech);
    await voice.speak(reply.speech);

    const target = reply.offer_click && elements.get(reply.offer_click);
    if (target) await offerClick(target);

    busy = false;
    overlay.setStatus(voice.supported ? "wake" : "nomic");
    overlay.collapseLater();
  }

  // ── 대신 누르기: 손님이 "네"라고 해야만 누릅니다 ───────────
  async function offerClick(el) {
    const label = el.innerText?.trim() || el.getAttribute("aria-label") || "";
    if (RISKY_LABEL_RE.test(label)) return;

    overlay.setStatus("confirm");
    const yes = await Promise.race([overlay.askConfirm(), voice.waitForYesNo(10_000)]);
    overlay.hideConfirm();
    voice.finishConfirm(false); // 버튼으로 답한 경우 음성 대기도 정리

    if (!yes) {
      overlay.say("알겠어요. 파란 테두리 버튼을 직접 눌러 주세요.");
      await voice.speak("알겠어요. 파란 테두리 버튼을 직접 눌러 주세요.");
      return;
    }
    if (!el.isConnected || !el.checkVisibility()) {
      overlay.say("화면이 바뀌었어요. 다시 \"도와줘\"라고 말씀해 주세요.");
      return;
    }
    overlay.clearHighlights();
    el.click(); // click()은 pointerdown 을 만들지 않으므로 막힘 감지에 잡히지 않습니다.
    overlay.say("눌러 드렸어요. 바뀐 화면을 확인해 주세요.");
    await voice.speak("눌러 드렸어요. 바뀐 화면을 확인해 주세요.");
  }

  // ── 막힘 감지 ─────────────────────────────────────
  let lastInteraction = 0; // 0 = 아직 아무도 화면을 만지지 않음 → 무응답 감지 안 함
  let idleArmed = false;
  let lastStuckAt = 0;
  let misstaps = [];
  let backTaps = [];

  function stuck(kind) {
    if (busy || Date.now() - lastStuckAt < STUCK_COOLDOWN_MS) return;
    lastStuckAt = Date.now();
    misstaps = [];
    backTaps = [];
    ask("", kind);
  }

  const isOurs = (e) => e.composedPath().some((n) => n.id === overlay.HOST_ID);

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (isOurs(e)) return;
      lastInteraction = Date.now();
      idleArmed = true;
      overlay.clearHighlights();

      const clickable = EK.findClickableAncestor(e.target);
      const now = Date.now();
      if (!clickable) {
        // 헛터치: 버튼이 아닌 곳을 누름
        misstaps = misstaps.filter((t) => now - t < MISSTAP_WINDOW_MS).concat(now);
        if (misstaps.length >= MISSTAP_COUNT) stuck("misstap");
      } else if (BACK_LABEL_RE.test(clickable.innerText ?? "")) {
        // 같은 동작 반복: 이전·취소를 자꾸 누름
        backTaps = backTaps.filter((t) => now - t < REPEAT_WINDOW_MS).concat(now);
        if (backTaps.length >= REPEAT_COUNT) stuck("repeat");
      }
    },
    true,
  );

  setInterval(() => {
    if (!idleArmed || busy || speechSynthesis.speaking) return;
    if (Date.now() - lastInteraction > IDLE_MS) {
      idleArmed = false; // 다음 터치가 있을 때까지 한 번만
      stuck("idle");
    }
  }, 1000);

  // ── 시작 ─────────────────────────────────────────
  overlay.init({
    onMicClick: () => {
      if (busy) return;
      if (!voice.supported) {
        overlay.say("이 브라우저는 음성 인식이 안 돼요. Chrome으로 열어 주세요.");
        return;
      }
      voice.expectQuestion();
    },
  });

  voice.start({
    onWake: async () => {
      if (busy) return;
      overlay.say("네, 말씀하세요.", { user: "" });
      await voice.speak("네, 말씀하세요.");
      voice.expectQuestion();
    },
    onQuestion: (text) => ask(text),
    onInterim: (text, mode) => {
      if (mode === "question") overlay.showUserSpeech(text);
    },
    onModeChange: (mode) => {
      if (!busy || mode === "confirm") overlay.setStatus(mode);
    },
    onError: (code) => {
      overlay.setStatus("nomic");
      if (code === "mic-denied") overlay.say("마이크 권한이 꺼져 있어요. 주소창 왼쪽 아이콘에서 마이크를 허용해 주세요.");
    },
  });

  // 개발용: 콘솔에서 EK.ask("세트는 어떻게 시켜요?") 로 말 없이 테스트
  EK.ask = ask;
  console.log("[이지키오스크] 보조 도구가 켜졌습니다. 콘솔에서 EK.readScreen() 으로 화면 읽기 결과를 볼 수 있어요.");
})();
