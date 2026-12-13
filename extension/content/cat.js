// 고양이 도우미 "이지" — 그림(SVG)과 움직임(CSS)
// overlay.js 가 이 그림을 가져다 씁니다. 디자인을 고칠 때는 이 파일만 보면 됩니다.
// 미리보기: 서버를 켜고 http://localhost:3000/dev/character.html
//
// 생김새: 납작한(플랫) 2D 인형. 머리와 몸이 하나로 이어진 통통한 실루엣,
//         작고 까만 점눈, 흰 가슴받이, 이마의 M 무늬(치즈냥).
//
// 중요한 구조 세 가지 ─────────────────────────────────────────
//  1. 머리와 몸은 '한 개의 path'(BODY)입니다. 따로 그리면 목에 이음새 선이 생깁니다.
//     그래서 고개를 갸웃하는 동작도 머리만 돌리지 않고 .lean 이 몸 전체를 기울입니다
//     (기준점은 바닥 한가운데). 인형이 갸우뚱하는 느낌이라 이음새가 아예 생기지 않습니다.
//  2. 눈은 작은 점입니다. 점눈은 눈동자를 굴려도 거의 안 보이므로, 표정은
//     눈 모양(점 / 웃는눈 / 크기)과 입으로 냅니다. GAZE 값을 작게 둔 이유입니다.
//  3. 비율: 가로 100 x 세로 127 정도를 유지하세요. 세로로 길어지면 귀엽지 않고
//     어정쩡해 보입니다. 머리를 키우고 싶으면 엉덩이 폭도 같이 키워야 합니다.
//
// 플랫 스타일의 규칙 — 그라데이션·흐림(blur)·반짝이를 쓰지 않습니다.
//   면은 한 가지 색으로 꽉 채우고, 입체감은 색 면을 겹쳐서만 냅니다 (흰 가슴받이, 어두운 뒷귀).
//   눈에 흰 반짝이를 넣으면 번들거려서 어색해집니다. 넣지 마세요.
//   키오스크 화면 위에 올라가므로 눈·윤곽선은 털색보다 확실히 어둡게 두세요.
//   (.cat 의 흰색 drop-shadow 가 어떤 배경에서도 테두리를 만들어 줍니다)
//
// 부품(class)            움직임
//   .tail               꼬리 살랑 (항상)
//   .torso              숨쉬기 (항상)
//   .lean               갸웃·끄덕 — 몸 전체가 바닥을 축으로 기울어집니다
//   .eye                눈 깜빡 (항상)
//   .pupils             눈동자 방향 (--gx, --gy: -2 ~ 2) — 점눈이라 아주 조금만
//   .pupil              눈 크기 (걱정은 작게, 놀람은 크게)
//   .mouth-open         말할 때 입 크기 (--mouth: 0 ~ 1)
//   .paw-l              앞발 흔들기 (mood-wave)
//
// 상태(class): idle / listening / thinking / speaking
// 기분(class): mood-happy / mood-worried / mood-surprised / mood-wave
(() => {
  const EK = (globalThis.EK ??= {});

  // 털 색은 여기 한 줄만 바꾸면 됩니다 — "cheese"(치즈) 또는 "tuxedo"(턱시도)
  const THEME = "cheese";

  const THEMES = {
    // 치즈: 주황 털 + 흰 가슴받이. 이마의 M 무늬와 꼬리 줄무늬가 치즈냥의 표식입니다
    cheese: {
      fur: "#f2ae63",
      furShade: "#dc9449", // 뒷귀·줄무늬
      belly: "#fffdff", // 가슴받이·주둥이·발
      line: "#7c4a26", // 윤곽선
      eye: "#3a2415", // 점눈
      nose: "#ff8f8f",
      pad: "#ffb3a7", // 발바닥
      ear: "#ffc3b5", // 귀 안쪽
      earShade: "#eda294",
      blush: "#f58b74",
      stripes: true,
    },
    // 턱시도: 까만 털 + 흰 가슴받이·발. 털이 어두우므로 점눈을 '크림색'으로 둡니다
    // (까만 털에 까만 눈을 두면 눈이 사라집니다).
    tuxedo: {
      fur: "#36313f",
      furShade: "#232029",
      belly: "#fffdff",
      line: "#17141d",
      eye: "#f7f0dd",
      nose: "#ff9aa6",
      pad: "#ffc0cb",
      ear: "#a8e6d3",
      earShade: "#7cc9b2",
      blush: "#e8798f",
      stripes: false,
    },
  };
  const C = { accent: "#2fae92", ...THEMES[THEME] }; // accent: 이름표·소리 표시 (공통)
  const L = `stroke="${C.line}" stroke-width="2.4" stroke-linejoin="round"`;

  // 머리와 몸을 한 번에 그리는 실루엣. 머리는 살짝 납작한 원, 허리에서 잘록, 엉덩이는 넓게.
  const BODY = `M70 14
    C99 14 120 34 120 58 C120 77 111 89 103 97
    C111 105 114 113 114 121 C114 133 103 141 89 141
    L51 141 C37 141 26 133 26 121 C26 113 29 105 37 97
    C29 89 20 77 20 58 C20 34 41 14 70 14 Z`;

  // 치즈냥 줄무늬. 턱시도일 때는 둘 다 그리지 않습니다.
  const stripe = (d) =>
    !C.stripes
      ? ""
      : `<g fill="none" stroke="${C.furShade}" stroke-width="3.4" stroke-linecap="round">${d}</g>`;
  // 이마의 M 무늬 — 몸통 위에 그립니다
  const browStripes = stripe(`<path d="M60 36 L57 23"/><path d="M70 34 L70 20"/><path d="M80 36 L83 23"/>`);
  // 꼬리 고리 — 꼬리 그룹 안에 넣어야 몸통에 가려지는 뿌리 쪽에 줄무늬만 뜨지 않습니다
  const tailStripes = stripe(`<path d="M116 122 l6 7"/><path d="M123 113 l9 -2"/>`);

  const svg = `
  <svg class="cat-svg" viewBox="0 0 140 150" aria-hidden="true">
    <ellipse class="ao" cx="70" cy="145" rx="40" ry="4" fill="${C.line}" opacity=".16"/>

    <g class="torso">
      <g class="lean">
        <g class="tail">
          <path d="M86 134 C116 138 130 120 126 102 C123 93 115 90 110 96" fill="none" stroke="${C.line}"
            stroke-width="14" stroke-linecap="round"/>
          <path d="M86 134 C116 138 130 120 126 102 C123 93 115 90 110 96" fill="none" stroke="${C.fur}"
            stroke-width="9.6" stroke-linecap="round"/>
          ${tailStripes}
        </g>

        <!-- 귀 (밑동은 곧 몸통이 덮습니다) -->
        <g ${L}>
          <path d="M23 50 C15 31 18 11 28 10 C38 9 54 21 63 33 Z" fill="${C.fur}"/>
          <path d="M117 50 C125 31 122 11 112 10 C102 9 86 21 77 33 Z" fill="${C.furShade}"/>
        </g>
        <path d="M30 42 C26 28 27 17 32 17 C38 17 48 28 53 36 Z" fill="${C.ear}"/>
        <path d="M110 42 C114 28 113 17 108 17 C102 17 92 28 87 36 Z" fill="${C.earShade}"/>

        <!-- 머리+몸 한 덩어리 -->
        <path d="${BODY}" fill="${C.fur}" ${L}/>

        ${browStripes}

        <!-- 짧은 앞발 (안쪽 끝은 가슴받이가 덮습니다) -->
        <ellipse cx="103" cy="112" rx="7.5" ry="9.5" fill="${C.fur}" ${L}/>
        <g class="paw-l"><ellipse cx="37" cy="112" rx="7.5" ry="9.5" fill="${C.fur}" ${L}/></g>

        <!-- 흰 가슴받이 · 뒷발 -->
        <ellipse cx="70" cy="117" rx="28" ry="22" fill="${C.belly}"/>
        <g>
          <ellipse cx="56" cy="137" rx="11.5" ry="7" fill="${C.belly}" ${L}/>
          <ellipse cx="56" cy="138" rx="4.8" ry="2.7" fill="${C.pad}"/>
        </g>
        <g>
          <ellipse cx="84" cy="137" rx="11.5" ry="7" fill="${C.belly}" ${L}/>
          <ellipse cx="84" cy="138" rx="4.8" ry="2.7" fill="${C.pad}"/>
        </g>

        <!-- 얼굴 -->
        <ellipse cx="29" cy="74" rx="8.5" ry="5" fill="${C.blush}"/>
        <ellipse cx="111" cy="74" rx="8.5" ry="5" fill="${C.blush}"/>

        <g class="eyes-open">
          <g class="eye">
            <g class="pupils"><ellipse class="pupil" cx="49" cy="60" rx="7" ry="8" fill="${C.eye}"/></g>
          </g>
          <g class="eye">
            <g class="pupils"><ellipse class="pupil" cx="91" cy="60" rx="7" ry="8" fill="${C.eye}"/></g>
          </g>
        </g>
        <g class="eyes-happy" fill="none" stroke="${C.eye}" stroke-width="4.8" stroke-linecap="round">
          <path d="M41 62 q8 -9 16 0"/><path d="M83 62 q8 -9 16 0"/>
        </g>
        <g class="brows" stroke="${C.eye}" stroke-width="3" stroke-linecap="round">
          <path d="M41 44 l13 -4"/><path d="M99 44 l-13 -4"/>
        </g>

        <ellipse cx="70" cy="80" rx="14" ry="8.5" fill="${C.belly}"/>
        <path d="M66.5 75 Q70 73.6 73.5 75 Q70 79.5 66.5 75 Z" fill="${C.nose}" stroke="${C.line}"
          stroke-width="1.4" stroke-linejoin="round"/>
        <path class="mouth-closed" d="M64.5 82 q2.8 3 5.5 0 q2.8 3 5.5 0" fill="none" stroke="${C.line}"
          stroke-width="2" stroke-linecap="round"/>
        <g class="mouth-open">
          <ellipse cx="70" cy="84" rx="6" ry="5.6" fill="#b5424d" stroke="${C.line}" stroke-width="1.8"/>
          <ellipse cx="70" cy="87" rx="3.4" ry="2.1" fill="${C.nose}"/>
        </g>
      </g>
    </g>

    <g class="sound" fill="none" stroke="${C.accent}" stroke-width="3.4" stroke-linecap="round">
      <path d="M126 52 q6 7 0 14"/><path d="M133 46 q11 13 0 26"/>
    </g>
    <g class="thought" fill="#fff" stroke="${C.line}" stroke-width="1.5">
      <circle cx="126" cy="48" r="3"/><circle cx="133" cy="38" r="4"/><circle cx="139" cy="27" r="4.5"/>
    </g>
  </svg>`;

  const css = `
    .cat { position: relative; flex: none; width: 112px; height: 120px; padding: 0; border: 0;
      background: none; cursor: pointer; pointer-events: auto;
      /* 흰 스티커 테두리: 어떤 색 키오스크 위에서도 고양이가 묻히지 않게 */
      filter: drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff) drop-shadow(0 0 1.5px #fff)
        drop-shadow(0 6px 10px rgb(0 0 0 / 0.3));
      transition: transform 0.15s; }
    .cat:active { transform: scale(0.94); }
    .cat-svg { width: 100%; height: 100%; display: block; overflow: visible; }
    .tag { position: absolute; left: 50%; bottom: -22px; transform: translateX(-50%);
      background: ${C.accent}; color: #fff; font-family: inherit; font-size: 13px; font-weight: 800; line-height: 1;
      padding: 4px 10px; border-radius: 999px; border: 2px solid #fff; white-space: nowrap;
      box-shadow: 0 2px 6px rgb(0 0 0 / 0.15); }

    .cat .tail { transform-box: view-box; transform-origin: 88px 134px; animation: ek-swish 2.8s ease-in-out infinite; }
    .cat .torso { transform-box: view-box; transform-origin: 70px 142px; animation: ek-breathe 3.4s ease-in-out infinite; }
    /* 갸웃 — 바닥을 축으로 몸 전체가 기웁니다 (머리만 돌리면 목에 이음새가 생깁니다) */
    .cat .lean { transform-box: view-box; transform-origin: 70px 142px; transform: rotate(-2deg); transition: transform 0.3s; }
    .cat .eye { transform-box: fill-box; transform-origin: center; animation: ek-blink 5s infinite; }
    .cat .pupils { transition: transform 0.25s;
      transform: translate(calc(var(--gx, 0) * 1px), calc(var(--gy, 0) * 1px)); }
    .cat .pupil { transform-box: fill-box; transform-origin: center; transition: transform 0.2s; }
    .cat .eyes-open { transition: opacity 0.15s; }
    .cat .eyes-happy, .cat .brows, .cat .sound, .cat .thought { opacity: 0; transition: opacity 0.2s; }
    .cat .mouth-open { transform-box: fill-box; transform-origin: center top; transform: scaleY(0); }
    .cat .paw-l { transform-box: view-box; transform-origin: 40px 120px; }

    @keyframes ek-swish { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(9deg); } }
    @keyframes ek-breathe { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.012, 1.025); } }
    @keyframes ek-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }

    /* 듣는 중: 갸우뚱 + 소리 표시 */
    .cat.listening .lean { transform: rotate(-7deg); }
    .cat.listening .sound { opacity: 1; animation: ek-sound 1.1s ease-in-out infinite; }
    @keyframes ek-sound { 50% { opacity: 0.35; } }

    /* 생각 중: 반대로 갸우뚱하며 위를 보고 생각 방울 */
    .cat.thinking .lean { transform: rotate(4deg); }
    .cat.thinking .pupils { transform: translate(1px, -2px); }
    .cat.thinking .thought { opacity: 1; }
    .cat.thinking .thought circle { animation: ek-think 1.2s ease-in-out infinite; }
    .cat.thinking .thought circle:nth-child(2) { animation-delay: 0.2s; }
    .cat.thinking .thought circle:nth-child(3) { animation-delay: 0.4s; }
    @keyframes ek-think { 50% { opacity: 0.3; } }

    /* 말하는 중: 목소리 크기대로 입 + 살짝 끄덕 */
    .cat.speaking .mouth-closed { opacity: 0; }
    .cat.speaking .mouth-open { transform: scaleY(calc(0.2 + var(--mouth, 0) * 0.8)); }
    .cat.speaking .lean { animation: ek-nod 1.6s ease-in-out infinite; }
    @keyframes ek-nod { 0%, 100% { transform: rotate(-2deg); } 50% { transform: rotate(-4.5deg); } }

    /* 기분 — 점눈이라 눈 '크기'와 입으로 표정을 냅니다 */
    .cat.mood-happy .eyes-open { opacity: 0; }
    .cat.mood-happy .eyes-happy { opacity: 1; }
    .cat.mood-worried .brows { opacity: 1; }
    .cat.mood-worried .pupil { transform: scale(0.8); }
    .cat.mood-surprised .pupil { transform: scale(1.4); }
    .cat.mood-surprised .mouth-closed { opacity: 0; }
    .cat.mood-surprised .mouth-open { transform: scaleY(0.6); }
    .cat.mood-wave .paw-l { animation: ek-wave 0.7s ease-in-out 3; }
    @keyframes ek-wave {
      0%, 100% { transform: none; }
      25%, 75% { transform: translate(-2px, -26px) rotate(-30deg); }
      50% { transform: translate(-2px, -26px) rotate(-6deg); }
    }

    /* 막힘 감지로 먼저 말 걸 때: 깡충 */
    .cat.cheer { animation: ek-hop 0.45s ease-out 3; }
    @keyframes ek-hop { 40% { transform: translateY(-12px); } }
  `;

  // 점눈이라 눈동자를 많이 굴리면 어색합니다 (overlay.js 의 lookAt 에서 사용)
  EK.cat = { svg, css, MOODS: ["happy", "worried", "surprised", "wave"], GAZE: 2 };
})();
