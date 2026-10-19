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

  // 질문 후 이 시간 안에 답이 안 오면 "잠시만요"를 먼저 말함
  // (서버 tts.js 의 COMMON_PHRASES 에도 같은 문장이 있어야 미리 만들어져서 바로 나옵니다)
  const ACK_AFTER_MS = 450;
  const ACK_PHRASES = ["네, 잠시만요.", "잠깐만요, 찾아볼게요."];
  let ackIndex = 0;

  const history = []; // 최근 대화 { user, assistant }
  let busy = false;
  let listenAfter = false; // 말하는 도중 고양이를 누르면, 말을 끊고 바로 질문을 받음

  /** 말풍선에 쓰고 + 고양이 입을 움직이며 소리 내어 읽기 */
  async function speakOut(text) {
    overlay.say(text);
    overlay.setSpeaking(true);
    await voice.speak(text);
    overlay.setSpeaking(false);
  }

  // ── 질문 → AI → 안내 ─────────────────────────────
  async function ask(question, trigger = "voice") {
    if (busy) return;
    busy = true;
    overlay.setStatus("thinking");
    if (trigger !== "voice") {
      // 막힘 감지로 먼저 말 걸 때: 깡충 + 앞발 흔들기
      overlay.cheer();
      overlay.setMood("wave", 2200);
    }
    overlay.say("잠시만요…", { user: trigger === "voice" ? question : "" });

    const { state, elements } = EK.readScreen();
    const request = chrome.runtime
      .sendMessage({ type: "assist", body: { question, trigger, screenState: state, history } })
      .catch((err) => console.warn("[이지키오스크] 서버 요청 실패", err));

    // 체감 속도: 질문했는데 답이 금방 안 오면, 조용히 기다리게 하지 않고 "잠시만요"부터 말함
    let ack = Promise.resolve();
    if (trigger === "voice") {
      const quick = await Promise.race([request.then(() => true), new Promise((r) => setTimeout(() => r(false), ACK_AFTER_MS))]);
      if (!quick) ack = speakOut(ACK_PHRASES[ackIndex++ % ACK_PHRASES.length]);
    }
    let reply = await request;
    if (reply?.speech) voice.prefetch(reply.speech); // "잠시만요" 하는 동안 진짜 답의 소리를 미리 받아 둠
    await ack;
    if (!reply?.speech) {
      reply = { speech: "연결이 원활하지 않아요. 잠시 후 다시 말씀해 주세요.", highlight: [], offer_click: null };
      overlay.setMood("worried", 4000);
    }

    history.push({ user: trigger === "voice" ? question : `(${trigger})`, assistant: reply.speech });
    if (history.length > 4) history.shift();

    const targets = (reply.highlight ?? []).map((id) => elements.get(id)).filter(Boolean);
    overlay.highlight(targets);
    overlay.placeFor(targets);
    overlay.setStatus(voice.supported ? "wake" : "nomic");
    // "잠시만요" 도중에 고양이를 눌러 말을 끊었다면, 답은 글자로만 보여 주고 바로 새 질문을 들음
    if (listenAfter) overlay.say(reply.speech);
    else await speakOut(reply.speech);

    const target = reply.offer_click && elements.get(reply.offer_click);
    if (target && !listenAfter) await offerClick(target);

    busy = false;
    overlay.setStatus(voice.supported ? "wake" : "nomic");
    overlay.collapseLater();
    if (listenAfter) {
      listenAfter = false;
      voice.expectQuestion();
    }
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
      await speakOut("알겠어요. 파란 테두리 버튼을 직접 눌러 주세요.");
      return;
    }
    if (!el.isConnected || !el.checkVisibility()) {
      overlay.say("화면이 바뀌었어요. 다시 \"도와줘\"라고 말씀해 주세요.");
      return;
    }
    overlay.clearHighlights();
    el.click(); // click()은 pointerdown 을 만들지 않으므로 막힘 감지에 잡히지 않습니다.
    overlay.setMood("happy", 3000);
    await speakOut("눌러 드렸어요. 바뀐 화면을 확인해 주세요.");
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
    if (!idleArmed || busy || voice.isSpeaking()) return;
    if (Date.now() - lastInteraction > IDLE_MS) {
      idleArmed = false; // 다음 터치가 있을 때까지 한 번만
      stuck("idle");
    }
  }, 1000);

  // ── 시작 ─────────────────────────────────────────
  overlay.init({
    // 고양이를 누르면: 말하는 중이면 말을 끊고, 바로 질문 듣기
    onCatClick: () => {
      if (!voice.supported) {
        overlay.say("이 브라우저는 음성 인식이 안 돼요. Chrome으로 열어 주세요.");
        return;
      }
      if (voice.isSpeaking()) {
        voice.stop();
        if (busy) listenAfter = true; // ask() 가 끝나면 듣기 시작
        else voice.expectQuestion();
        return;
      }
      if (!busy) voice.expectQuestion();
    },
  });

  voice.start({
    onWake: async () => {
      if (busy) return;
      overlay.say("", { user: "" });
      overlay.setMood("surprised", 800); // 불렀더니 깜짝
      await speakOut("네, 말씀하세요.");
      voice.expectQuestion();
    },
    onLevel: (level) => overlay.setMouth(level),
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
