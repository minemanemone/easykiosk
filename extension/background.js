// 백그라운드(서비스 워커)
// ① content script 의 AI 요청을 중계 서버로 전달 — 키오스크가 어떤 주소에 있든 CORS 문제 없이 보낼 수 있음
// ② 툴바의 확장 프로그램 아이콘을 누르면, localhost 가 아닌 페이지에도 도우미를 켬

const SERVER_URL = "http://localhost:3000"; // TODO: 옵션 화면에서 바꿀 수 있게

// manifest.json 의 content_scripts.js 와 같은 순서여야 합니다.
const CONTENT_FILES = ["content/screen-reader.js", "content/voice.js", "content/overlay.js", "content/assistant.js"];

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "assist") return;
  fetch(`${SERVER_URL}/api/assist`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(msg.body),
  })
    .then((res) => res.json())
    .then(sendResponse)
    .catch((err) => sendResponse({ error: String(err) }));
  return true; // 비동기로 응답한다는 표시
});

chrome.action.onClicked.addListener((tab) => {
  chrome.scripting.executeScript({ target: { tabId: tab.id }, files: CONTENT_FILES }).catch((err) => {
    console.warn("이 페이지에는 도우미를 켤 수 없습니다:", err.message);
  });
});
