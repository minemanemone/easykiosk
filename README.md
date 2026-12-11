# 🙋 이지키오스크 (easykiosk)

**고령층을 위한 음성 AI 기반 키오스크 주문 안내 시스템**

키오스크 속에 들어가는 AI가 아니라, **어떤 키오스크 위에서든 동작하는 보조 도구**(크롬 확장 프로그램)입니다.
키오스크 앞에서 **"도와줘"**라고 말하면, 도구가 지금 화면을 읽고 다음에 할 일을 짧고 쉬운 말로 알려 주며, 눌러야 할 버튼을 화면에 표시합니다.

```
 [키오스크 웹페이지]  ← AI 코드 없음, 수정하지 않음
        ▲ 위에 덮음
 [이지키오스크 도우미 (크롬 확장)]
   화면 읽기 → "도와줘" 음성 질문 → AI 안내(음성) + 버튼 하이라이트
   막힘 감지(무응답·헛터치·반복) → 먼저 말 걸기 → 정말 막히면 "대신 눌러 드릴까요?"
```

자세한 설계, 데이터 형식, 역할 분담, 일정은 **[docs/DESIGN.md](docs/DESIGN.md)**에 있습니다.

## 개발 환경 설치

1. [Node.js](https://nodejs.org) 22.9 이상과 Chrome을 설치합니다.
2. 저장소를 받고 패키지를 설치합니다.
   ```bash
   git clone https://github.com/minemanemone/easykiosk.git
   cd easykiosk
   npm install
   ```
3. `.env.example`을 복사해서 `.env`를 만들고 `OPENAI_API_KEY`를 넣습니다. 키는 팀 대화방에서 받으세요.
4. 서버를 실행합니다.
   ```bash
   npm run dev     # 실제 AI 연결
   npm run mock    # API 키 없이 가짜 응답으로 개발
   ```
5. **확장 프로그램 설치** (처음 한 번만)
   1. Chrome 주소창에 `chrome://extensions`를 입력합니다.
   2. 오른쪽 위 **개발자 모드**를 켭니다.
   3. **압축해제된 확장 프로그램을 로드합니다**를 누르고, 이 저장소의 `extension` 폴더를 선택합니다.
6. http://localhost:3000/ 에서 키오스크를 하나 열고 (burger/ 햄버거 주문, cafe/ 어려운 주문, gov/ 무인민원발급기, hospital/ 병원 접수, cinema/ 영화 예매) 마이크 권한을 허용한 뒤, 화면을 한 번 터치하고 **"도와줘"**라고 말해 보세요.

### 개발 팁

- `extension/` 코드를 고친 뒤에는 `chrome://extensions`에서 🔄(새로고침)을 누르고 키오스크 페이지도 새로고침해야 반영됩니다.
- **말 없이 테스트하기:** 키오스크 페이지에서 F12를 눌러 콘솔을 엽니다. 콘솔 위쪽 `top` 드롭다운을 **이지키오스크 도우미**로 바꾼 뒤 다음을 입력합니다.
  ```js
  EK.readScreen().state       // 화면 읽기 결과 확인
  EK.ask("세트는 어떻게 시켜요?")  // 음성 대신 글자로 질문
  ```
- **캐릭터 미리보기:** http://localhost:3000/dev/character.html 에서 이지의 모든 표정을 한눈에 볼 수 있어요. 그림은 `extension/content/cat.js`만 고치면 됩니다.
- localhost가 아닌 다른 웹 키오스크에서는 툴바의 확장 프로그램 아이콘을 누르면 도우미가 켜집니다.
- **메뉴 사진 만들기:** 메뉴를 추가했다면 `node --env-file=.env tools/make-menu-photos.mjs` 를 실행하면, 아직 사진이 없는 메뉴만 OpenAI 이미지 모델로 만들어 `kiosks/*/img/` 에 저장합니다. (한 장만: `--only 메뉴id`, 다시 만들기: `--force`)
- 키오스크는 실제 매장처럼 **세로 9:16 화면 + 기계 틀**(`kiosks/shared/device.*`)로 보이고, 창 크기에 맞게 통째로 확대·축소됩니다. 크게 보려면 F11(전체 화면)을 누르세요.
- 서버 콘솔에 질문마다 `응답 시간 | 화면 | 질문 → 답변 [하이라이트]`가 찍힙니다. 테스트 기록에 활용하세요.

## 폴더 구조

```
extension/   ★ 보조 도구 (크롬 확장 프로그램)
  content/screen-reader.js   화면 읽기 (처음 보는 화면에서 버튼·글자·팝업 찾기)
  content/voice.js           "도와줘" 호출어, 질문 받기, 네/아니요, 음성 안내
  content/cat.js             고양이 도우미 "이지" 그림·표정·움직임
  content/overlay.js         고양이 배치, 말풍선, 하이라이트, 확인 버튼
  content/assistant.js       전체 흐름, 막힘 감지, 대신 누르기
  background.js              AI 요청을 서버로 중계
server/      AI 중계 서버 (OpenAI 키 보관) + 키오스크 페이지 제공
kiosks/      시연용 키오스크 (AI 코드 없음) — burger/ (실제 프랜차이즈 같은 주문기), cafe/ (어려운 키오스크),
             gov/ (무인민원발급기), hospital/ (병원 접수기), cinema/ (영화관 발권기)
docs/        설계 문서
```

## 참고

- 기본 모델은 `gpt-5.4-mini`(추론 강도 `low`)입니다. `.env`의 `OPENAI_MODEL`, `OPENAI_REASONING_EFFORT`로 바꿀 수 있습니다.
- 결제는 실제로 이루어지지 않고, 3초 뒤 완료되는 시연용입니다.
