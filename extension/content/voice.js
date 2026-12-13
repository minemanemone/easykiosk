// 음성 — "도와줘" 호출어 감지(항상 듣기) + 질문 받기 + 네/아니요 확인 + 음성 안내(TTS)
// 음성 인식: 브라우저 내장 Web Speech API (Chrome / Edge, 인터넷 필요)
// 음성 안내: 서버의 AI 음성(/api/tts) → 안 되면 브라우저 기본 목소리
//
// 듣기 모드
//   wake     : 호출어("도와줘")만 기다림. "도와줘, 세트는 어떻게 해?"처럼 한 번에 말하면 바로 질문으로 처리
//   question : 다음 한 문장을 질문으로 받음 (호출어 다음, 또는 🎤 버튼을 눌렀을 때)
//   confirm  : "대신 눌러 드릴까요?"에 대한 네/아니요
(() => {
  const EK = (globalThis.EK ??= {});
  const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

  // "이지야"는 고양이 도우미 이름 부르기
  const WAKE_RE = /도와\s*(줘|주세요|주세여|줄래|줄래요|달라)|도우미|이지\s*야/;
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
  // 1순위: 서버의 AI 음성(부드러운 목소리) → 실패하면 2순위: 브라우저 기본 목소리
  let currentAudio = null;
  let audioCtx = null;
  const level = (v) => handlers.onLevel?.(v); // 말소리 크기(0~1) → 고양이 입 모양

  /** 오디오 소리 크기를 재서 level 로 알려 줌. 측정이 안 되면 흉내만 냄. 멈추는 함수를 돌려줌 */
  async function meter(audio) {
    try {
      audioCtx ??= new AudioContext();
      // 화면을 한 번도 안 눌렀으면 resume() 이 끝나지 않을 수 있어 0.3초만 기다림
      if (audioCtx.state !== "running") await Promise.race([audioCtx.resume(), new Promise((r) => setTimeout(r, 300))]);
      // 멈춘 AudioContext 에 연결하면 소리가 안 나므로, 실행 중일 때만 연결
      if (audioCtx.state === "running") {
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        audioCtx.createMediaElementSource(audio).connect(analyser);
        analyser.connect(audioCtx.destination);
        const data = new Uint8Array(analyser.fftSize);
        let raf;
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (const v of data) sum += ((v - 128) / 128) ** 2;
          level(Math.min(1, Math.sqrt(sum / data.length) * 9));
          raf = requestAnimationFrame(tick);
        };
        tick();
        return () => (cancelAnimationFrame(raf), level(0));
      }
    } catch {}
    return fakeMouth();
  }
  /** 짧은 효과음 (파일 없이 직접 만든 부드러운 소리). "listen" = 듣기 시작 띵-딩 */
  function chime(kind = "listen") {
    if (!audioCtx || audioCtx.state !== "running") return; // 화면을 한 번 누르기 전에는 소리를 낼 수 없음
    const notes = { listen: [660, 880] }[kind] ?? [660];
    const t0 = audioCtx.currentTime;
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = t0 + i * 0.11;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
  // 첫 터치 때 소리 장치를 깨워 둠 (그래야 효과음·입 모양 측정이 바로 됨)
  addEventListener(
    "pointerdown",
    () => {
      try {
        audioCtx ??= new AudioContext();
        audioCtx.resume();
      } catch {}
    },
    { capture: true, once: true },
  );

  function fakeMouth() {
    const t = setInterval(() => level(0.25 + Math.random() * 0.6), 110);
    return () => (clearInterval(t), level(0));
  }

  let serverUrl = null;
  async function getServerUrl() {
    try {
      serverUrl ??= await chrome.runtime.sendMessage({ type: "server-url" });
    } catch {}
    return serverUrl;
  }

  function makeAudio(text) {
    const audio = new Audio();
    audio.crossOrigin = "anonymous"; // 소리 크기를 재려면 필요 (서버가 CORS 허용)
    audio.preload = "auto";
    audio.src = `${serverUrl}/api/tts?text=${encodeURIComponent(text)}`;
    return audio;
  }

  // 다른 말을 하는 동안 다음에 할 말의 소리를 미리 받아 둠 → 끝나자마자 바로 이어서 재생
  const prefetched = new Map();
  async function prefetch(text) {
    if (!text || prefetched.has(text) || !(await getServerUrl())) return;
    prefetched.set(text, makeAudio(text));
    if (prefetched.size > 5) prefetched.delete(prefetched.keys().next().value);
  }

  async function playAiVoice(text) {
    if (!(await getServerUrl())) return false;
    const audio = (currentAudio = prefetched.get(text) ?? makeAudio(text));
    prefetched.delete(text);
    audio.playbackRate = EK.settings?.slow ? 0.8 : 1; // 설정: 천천히 말하기
    const stopMeter = await meter(audio);
    try {
      await audio.play(); // 서버가 소리를 만들어 보내기 시작하면 바로 재생
      // 재생 도중 끊기면(서버 오류 등) 조용히 넘어가지 말고 브라우저 목소리로 이어서 읽어야 합니다.
      return await new Promise((r) => {
        audio.onended = audio.onpause = () => r(true); // 다 읽었거나, 사용자가 끊음
        audio.onerror = () => r(false); // 실패 → 브라우저 목소리로
      });
    } catch {
      return false; // mock 모드(204), 서버 오류, 자동 재생 차단 등 → 브라우저 목소리로
    } finally {
      stopMeter();
      currentAudio = null;
    }
  }

  // 브라우저 목소리 중에서는 자연스러운 목소리(Edge 의 "Natural" 등)를 먼저 고릅니다.
  let koreanVoice = null;
  function pickVoice() {
    if (koreanVoice) return koreanVoice;
    const ko = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("ko"));
    koreanVoice = ko.find((v) => /natural|neural|online/i.test(v.name)) ?? ko.find((v) => /google/i.test(v.name)) ?? ko[0] ?? null;
    return koreanVoice;
  }
  speechSynthesis.addEventListener?.("voiceschanged", () => ((koreanVoice = null), pickVoice()));

  function playBrowserVoice(text) {
    return new Promise((resolve) => {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ko-KR";
      u.voice = pickVoice();
      u.rate = EK.settings?.slow ? 0.72 : 0.9; // 어르신을 위해 조금 천천히 (설정에서 더 느리게)
      const stopMouth = fakeMouth();
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        stopMouth();
        resolve();
      };
      u.onend = u.onerror = finish;
      // 브라우저가 onend 를 안 보내는 경우 대비 (페이지를 한 번도 터치하지 않으면 TTS가 막힐 수 있음)
      setTimeout(finish, 2500 + text.length * 250);
      speechSynthesis.speak(u);
    });
  }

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
      chime("listen"); // "이제 말씀하세요" 신호
      if (!running && wanted) spin();
    },

    prefetch,
    chime,

    /** 네/아니요 기다리기 → Promise<boolean> (시간 초과 시 false) */
    waitForYesNo(timeoutMs = 10_000) {
      return new Promise((resolve) => {
        confirmResolve = resolve;
        setMode("confirm", timeoutMs);
      });
    },
    finishConfirm,

    /** 문장을 소리 내어 읽기. 읽는 동안에는 음성 인식을 잠시 멈춥니다. */
    async speak(text) {
      if (!text) return;
      speaking = true;
      rec?.abort();
      EK.voice.stop();
      try {
        if (!(await playAiVoice(text))) await playBrowserVoice(text);
      } finally {
        speaking = false;
        // 스피커 소리의 끝자락을 다시 알아듣지 않도록 잠깐 쉬었다가 듣기 재개
        setTimeout(spin, 400);
      }
    },

    /** 말하는 중이면 바로 멈춤 (고양이를 눌러 말을 끊을 때) */
    stop() {
      currentAudio?.pause();
      speechSynthesis.cancel();
    },

    isSpeaking: () => speaking,
    getMode: () => mode, // wake | question | confirm
  };
})();
