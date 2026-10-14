// 음성 — "도와줘" 호출어 감지(항상 듣기) + 질문 받기 + 네/아니요 확인 + 음성 안내(TTS)
// 브라우저 내장 Web Speech API 사용 (Chrome / Edge). 음성 인식은 인터넷 연결이 필요합니다.
//
// 듣기 모드
//   wake     : 호출어("도와줘")만 기다림. "도와줘, 세트는 어떻게 해?"처럼 한 번에 말하면 바로 질문으로 처리
//   question : 다음 한 문장을 질문으로 받음 (호출어 다음, 또는 🎤 버튼을 눌렀을 때)
//   confirm  : "대신 눌러 드릴까요?"에 대한 네/아니요
(() => {
  const EK = (globalThis.EK ??= {});
  const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

  const WAKE_RE = /도와\s*(줘|주세요|주세여|줄래|줄래요|달라)|도우미/;
  const YES_RE = /^(네|내|예|응|어|그래|좋아)|눌러|부탁/;
  const NO_RE = /아니|괜찮|됐어|싫어|하지\s*마|안\s*해/;

  let rec = null;
  let running = false;
  let wanted = false; // 듣기를 켜 둔 상태인지
  let speaking = false; // TTS 중에는 듣지 않음 (스피커 소리를 다시 인식하는 것 방지)
  let mode = "wake";
  let modeTimer = null;
  let confirmResolve = null;
  let handlers = {};

  function setMode(next, timeoutMs) {
    mode = next;
    clearTimeout(modeTimer);
    if (timeoutMs) {
      modeTimer = setTimeout(() => {
        if (mode !== next) return;
        if (next === "confirm") finishConfirm(false);
        else setMode("wake");
      }, timeoutMs);
    }
    handlers.onModeChange?.(next);
  }

  function handleFinal(raw) {
    const text = raw.trim();
    if (!text) return;
    if (mode === "confirm") {
      if (NO_RE.test(text)) finishConfirm(false);
      else if (YES_RE.test(text)) finishConfirm(true);
      return;
    }
    if (mode === "question") {
      setMode("wake");
      handlers.onQuestion?.(text);
      return;
    }
    if (!WAKE_RE.test(text)) return;
    const rest = text.replace(WAKE_RE, " ").replace(/[\s,.!?~]+/g, " ").trim();
    if (rest.length >= 3) handlers.onQuestion?.(rest);
    else handlers.onWake?.();
  }

  function spin() {
    if (!wanted || running || speaking) return;
    rec = new Recognition();
    rec.lang = "ko-KR";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) handleFinal(r[0].transcript);
        else handlers.onInterim?.(r[0].transcript, mode);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wanted = false;
        handlers.onError?.("mic-denied");
      }
      // no-speech, network, aborted 등은 onend 에서 다시 시작
    };
    rec.onend = () => {
      running = false;
      rec = null;
      setTimeout(spin, 300); // Chrome은 일정 시간이 지나면 인식을 끊으므로 계속 다시 켭니다.
    };
    try {
      rec.start();
      running = true;
    } catch {
      running = false;
    }
  }

  function finishConfirm(value) {
    const resolve = confirmResolve;
    confirmResolve = null;
    if (mode === "confirm") setMode("wake");
    resolve?.(value);
  }

  // ── TTS ──────────────────────────────────────────
  let koreanVoice = null;
  const pickVoice = () => (koreanVoice ??= speechSynthesis.getVoices().find((v) => v.lang.startsWith("ko")) ?? null);
  speechSynthesis.addEventListener?.("voiceschanged", pickVoice);

  EK.voice = {
    supported: Boolean(Recognition),

    /** 항상 듣기 시작. handlers: onWake, onQuestion(text), onInterim(text, mode), onModeChange(mode), onError(code) */
    start(h) {
      handlers = h;
      if (!Recognition) {
        handlers.onError?.("unsupported");
        return;
      }
      wanted = true;
      spin();
    },

    /** 호출어 없이 바로 다음 한 문장을 질문으로 받기 (🎤 버튼, 호출어 직후) */
    expectQuestion(timeoutMs = 10_000) {
      setMode("question", timeoutMs);
      if (!running && wanted) spin();
    },

    /** 네/아니요 기다리기 → Promise<boolean> (시간 초과 시 false) */
    waitForYesNo(timeoutMs = 10_000) {
      return new Promise((resolve) => {
        confirmResolve = resolve;
        setMode("confirm", timeoutMs);
      });
    },
    finishConfirm,

    /** 문장을 소리 내어 읽기. 읽는 동안에는 음성 인식을 잠시 멈춥니다. */
    speak(text) {
      return new Promise((resolve) => {
        if (!text) return resolve();
        speaking = true;
        rec?.abort();
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "ko-KR";
        u.voice = pickVoice();
        u.rate = 0.9; // 어르신을 위해 조금 천천히
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          speaking = false;
          spin();
          resolve();
        };
        u.onend = u.onerror = finish;
        // 브라우저가 onend 를 안 보내는 경우 대비 (페이지를 한 번도 터치하지 않으면 TTS가 막힐 수 있음)
        setTimeout(finish, 2500 + text.length * 250);
        speechSynthesis.speak(u);
      });
    },
  };
})();
