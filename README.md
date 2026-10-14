# 🍔 이지키오스크 (easykiosk)

**고령층을 위한 음성 AI 기반 키오스크 주문 안내 시스템**

음식 주문 키오스크 화면(메뉴 선택 → 선택사항 → 장바구니 → 결제)을 웹으로 만들고, 그 위에서 음성 AI 안내원이 동작합니다.
손님이 말로 물어보면 AI가 **현재 화면 상태**를 보고 다음 행동을 짧고 쉬운 말로 알려 주며, 눌러야 할 버튼을 **하이라이트**로 표시합니다.

```
🎤 마이크 ─▶ STT(브라우저) ─▶ 질문 + 화면 상태(JSON) ─▶ 서버 /api/assist ─▶ OpenAI API
                                                                         │
     🔊 TTS(브라우저) ◀── { speech, highlight } ◀────────────────────────┘
     👆 버튼 하이라이트 ◀──┘
```

## 실행 방법

1. [Node.js](https://nodejs.org) 22.9 이상 설치
2. 패키지 설치
   ```bash
   npm install
   ```
3. API 키 설정: `.env.example`을 복사해서 `.env`를 만들고 `OPENAI_API_KEY`를 입력
4. 실행
   ```bash
   npm run dev     # 실제 AI 연결 (파일 저장 시 서버 자동 재시작)
   npm run mock    # API 키 없이 가짜 응답으로 화면·음성만 개발할 때
   ```
5. **Chrome 또는 Edge**에서 http://localhost:3000 접속
   - 음성 인식은 Chrome/Edge에서만 동작하며, 처음 마이크 버튼을 누를 때 권한을 허용해야 합니다.
   - http://localhost:3000/?dev 로 열면 글자로 질문할 수 있는 입력창이 나옵니다. (마이크 없이 테스트할 때)

## 폴더 구조

```
easykiosk/
├─ public/                 ← 브라우저에서 동작하는 키오스크 화면
│  ├─ index.html           화면 5개(시작/메뉴/장바구니/결제/완료) + 선택사항 창 + 음성 안내 영역
│  ├─ styles.css           큰 글씨·큰 버튼 스타일, 하이라이트 효과
│  └─ js/
│     ├─ menu.js           메뉴·가격·결제 방법 데이터 (서버도 함께 사용)
│     ├─ app.js            화면 흐름, 버튼 동작, AI에게 보낼 "화면 상태" 만들기
│     ├─ voice.js          음성 인식(STT)·음성 안내(TTS) — Web Speech API
│     └─ assistant.js      음성 질의응답 흐름, 버튼 하이라이트, 무응답 감지
└─ server/                 ← API 키를 숨기기 위한 중계 서버
   ├─ index.js             정적 파일 제공 + POST /api/assist
   ├─ llm.js               OpenAI API 호출 (Responses API, 구조화된 JSON 응답)
   └─ prompt.js            AI 안내원 시스템 프롬프트 + 응답 형식(JSON 스키마)
```

## 화면 상태 ↔ AI 응답 형식 (JSON)

화면의 모든 버튼에는 `data-ai-id`가 붙어 있습니다. 질문할 때마다 지금 보이는 버튼 목록을 함께 보냅니다.

**요청 (화면 → 서버)**
```json
{
  "question": "세트는 어떻게 시켜요?",
  "screenState": {
    "screen": "menu",
    "screenTitle": "선택사항 고르기 창",
    "orderType": "매장",
    "optionWindow": { "menu": "불고기버거", "chosen": "아직 고르지 않음", "qty": 1, "missing": "단품 또는 세트를 먼저 골라 주세요" },
    "cart": [],
    "total": "0원",
    "buttons": [
      { "id": "opt-single", "label": "단품 4,500원" },
      { "id": "opt-set", "label": "세트 7,000원 감자튀김 + 음료" },
      { "id": "opt-add", "label": "장바구니에 담기 · 4,500원", "primary": true }
    ]
  }
}
```

**응답 (서버 → 화면)**
```json
{ "speech": "가운데 '세트' 버튼을 눌러 주세요. 감자튀김과 음료가 함께 나와요.", "highlight": ["opt-set"] }
```

서버는 AI가 화면에 없는 버튼 id를 말하더라도 걸러 낸 뒤 화면으로 보냅니다.

## 회차별 작업 위치

| 회차 | 내용 | 주로 작업할 곳 | 현재 상태 |
|---|---|---|---|
| 1~3 | 계획, 문제 조사, UI 구조·시나리오 | (문서) | — |
| 4 | STT / TTS 학습 | `public/js/voice.js` | ✅ 기본 구현 |
| 5 | 키오스크 화면 프로토타입 | `index.html`, `styles.css`, `app.js` | ✅ 기본 구현 — 디자인 다듬기 필요 |
| 6 | LLM API, 화면 상태·응답 JSON 구조 | `server/llm.js`, `app.js`의 `getScreenState()` | ✅ 기본 구현 |
| 7 | 음성 질의응답 (STT → LLM → TTS) | `public/js/assistant.js` | ✅ 기본 구현 |
| 8 | 화면 상태 연동, 버튼 하이라이트 | `assistant.js`의 `highlight()`, `styles.css`의 `.ai-highlight` | ✅ 기본 구현 |
| 9 | 고령층 맞춤 안내 프롬프트 | `server/prompt.js` | 🟡 초안 |
| 10 | 막힘 감지(무응답·오조작), 도움 제안 | `assistant.js` 하단 | 🟡 무응답(20초)만 구현, 오조작 감지는 TODO |
| 11~13 | 통합 테스트, 사용성 테스트 | `server/index.js` 콘솔 로그(응답 시간·질문·답변) 활용 | — |

## 참고

- 기본 모델은 `gpt-5.4-mini`(추론 강도 `low`)이고, `.env`의 `OPENAI_MODEL`·`OPENAI_REASONING_EFFORT`로 바꿀 수 있습니다. 키오스크는 응답이 빨라야 하므로, 모델과 추론 강도를 바꿔 가며 응답 속도·안내 품질을 비교해 보는 것도 좋은 실험 주제입니다.
- 서버 콘솔에 질문마다 `응답 시간 | 화면 | 질문 → 답변 [하이라이트]`가 찍히므로, 테스트 기록에 그대로 활용할 수 있습니다.
- 결제는 실제로 이루어지지 않고, 3초 뒤 완료되는 시연용입니다.
