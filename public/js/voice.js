// 음성 인식(STT)과 음성 안내(TTS) — 브라우저 내장 Web Speech API 사용
// Chrome / Edge 에서 동작합니다. (localhost 또는 https 에서만 마이크 사용 가능)

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export const sttSupported = Boolean(Recognition);
export const ttsSupported = "speechSynthesis" in window;

let recognizer = null;

/** 한 문장을 듣고 인식된 글자를 돌려줍니다. 아무 말이 없으면 빈 문자열. */
export function listen({ onInterim } = {}) {
  return new Promise((resolve, reject) => {
    if (!Recognition) return reject(new Error("이 브라우저는 음성 인식을 지원하지 않습니다."));
    stopSpeaking();

    recognizer = new Recognition();
    recognizer.lang = "ko-KR";
    recognizer.interimResults = true;
    recognizer.maxAlternatives = 1;

    let finalText = "";
    recognizer.onresult = (e) => {
      let interim = "";
      for (const result of e.results) {
        if (result.isFinal) finalText = result[0].transcript;
        else interim += result[0].transcript;
      }
      onInterim?.(finalText || interim);
    };
    recognizer.onerror = (e) => {
      // no-speech / aborted 는 "말이 없었음"으로 처리
      if (e.error === "no-speech" || e.error === "aborted") resolve("");
      else reject(new Error(e.error));
    };
    recognizer.onend = () => {
      recognizer = null;
      resolve(finalText.trim());
    };
    recognizer.start();
  });
}

export function stopListening() {
  recognizer?.stop();
}

let koreanVoice = null;
function pickVoice() {
  if (koreanVoice || !ttsSupported) return koreanVoice;
  koreanVoice = speechSynthesis.getVoices().find((v) => v.lang.startsWith("ko")) ?? null;
  return koreanVoice;
}
if (ttsSupported) speechSynthesis.onvoiceschanged = pickVoice;

/** 문장을 소리 내어 읽습니다. 다 읽으면 resolve. */
export function speak(text) {
  return new Promise((resolve) => {
    if (!ttsSupported || !text) return resolve();
    stopSpeaking();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ko-KR";
    u.voice = pickVoice();
    u.rate = 0.9; // 어르신을 위해 조금 천천히
    u.onend = u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if (ttsSupported) speechSynthesis.cancel();
}
