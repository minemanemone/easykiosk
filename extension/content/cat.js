// 고양이 도우미 "이지" — 그림(SVG)과 움직임(CSS)
// overlay.js 가 이 그림을 가져다 씁니다. 디자인을 고칠 때는 이 파일만 보면 됩니다.
// 미리보기: 서버를 켜고 http://localhost:3000/dev/character.html
//
// 생김새: 큰 머리의 검은 고양이, 아주 큰 크림색 눈, 민트색 귀 안쪽·스카프, 두꺼운 외곽선
//
// 부품(class)            움직임
//   .tail               꼬리 살랑 (항상)
//   .torso              숨쉬기 (항상)
//   .head               평소 살짝 갸웃, 듣는 중 더 갸웃, 말할 때 끄덕
//   .eye                눈 깜빡 (항상)
//   .pupils             눈동자 방향 (--gx, --gy: -4 ~ 4)
//   .mouth-open         말할 때 입 크기 (--mouth: 0 ~ 1)
//   .paw-l              앞발 흔들기 (mood-wave)
//
// 상태(class): idle / listening / thinking / speaking
// 기분(class): mood-happy / mood-worried / mood-surprised / mood-wave
(() => {
  const EK = (globalThis.EK ??= {});

  const C = {
    fur: "#1c1819", // 검은 털
    gloss: "#3d3438", // 털의 윤기
    line: "#3b2c26", // 외곽선 (털보다 살짝 밝아서 겹친 부분이 보임)
    eye: "#f4efd3", // 크림색 눈
    pupil: "#120f10",
    mint: "#a6dfb1", // 귀 안쪽
    scarf: "#3fb596",
    scarfDark: "#2c937a",
    blush: "#ff8fa3",
  };
  const L = `stroke="${C.line}" stroke-width="3" stroke-linejoin="round"`;

  const svg = `
  <svg class="cat-svg" viewBox="0 0 140 150" aria-hidden="true">
    <ellipse cx="70" cy="147" rx="40" ry="3.5" fill="#000" opacity=".14"/>

    <g class="tail">
      <path d="M92 134 C121 140 134 121 129 101 C127 91 119 87 114 92" fill="none" stroke="${C.line}" stroke-width="13" stroke-linecap="round"/>
      <path d="M92 134 C121 140 134 121 129 101 C127 91 119 87 114 92" fill="none" stroke="${C.fur}" stroke-width="8" stroke-linecap="round"/>
    </g>

    <g class="torso">
      <ellipse cx="70" cy="120" rx="32" ry="25" fill="${C.fur}" ${L}/>
      <rect x="71" y="118" width="17" height="27" rx="8.5" fill="${C.fur}" ${L}/>
      <g class="paw-l"><rect x="52" y="118" width="17" height="27" rx="8.5" fill="${C.fur}" ${L}/></g>

      <path d="M46 94 Q70 107 94 94 L93 102 Q70 116 47 102 Z" fill="${C.scarf}" ${L}/>
      <path d="M63 106 L77 106 L70 121 Z" fill="${C.scarfDark}" ${L}/>

      <g class="head">
        <g ${L}>
          <path d="M33 36 L36 2 L64 20 Z" fill="${C.fur}"/>
          <path d="M41 29 L42 12 L56 21 Z" fill="${C.mint}" stroke="none"/>
          <path d="M107 36 L104 2 L76 20 Z" fill="${C.fur}"/>
          <path d="M99 29 L98 12 L84 21 Z" fill="${C.mint}" stroke="none"/>
        </g>
        <ellipse cx="70" cy="58" rx="47" ry="40" fill="${C.fur}" ${L}/>
        <path d="M37 33 q11 -13 28 -14" fill="none" stroke="${C.gloss}" stroke-width="4" stroke-linecap="round"/>

        <ellipse cx="32" cy="82" rx="6.5" ry="3.8" fill="${C.blush}" opacity=".55"/>
        <ellipse cx="108" cy="82" rx="6.5" ry="3.8" fill="${C.blush}" opacity=".55"/>

        <g class="eyes-open">
          <g class="eye">
            <circle cx="50" cy="60" r="20.5" fill="${C.eye}" ${L}/>
            <g class="pupils">
              <ellipse class="pupil" cx="50" cy="60" rx="12" ry="15" fill="${C.pupil}"/>
              <circle cx="54.5" cy="53" r="3.2" fill="#fff" opacity=".9"/>
            </g>
          </g>
          <g class="eye">
            <circle cx="90" cy="60" r="20.5" fill="${C.eye}" ${L}/>
            <g class="pupils">
              <ellipse class="pupil" cx="90" cy="60" rx="12" ry="15" fill="${C.pupil}"/>
              <circle cx="94.5" cy="53" r="3.2" fill="#fff" opacity=".9"/>
            </g>
          </g>
        </g>
        <g class="eyes-happy" fill="none" stroke="${C.eye}" stroke-width="6" stroke-linecap="round">
          <path d="M36 64 q14 -16 28 0"/><path d="M76 64 q14 -16 28 0"/>
        </g>
        <g class="brows" stroke="${C.eye}" stroke-width="3.5" stroke-linecap="round">
          <path d="M37 35 l14 -5"/><path d="M103 35 l-14 -5"/>
        </g>

        <path class="mouth-closed" d="M64 86 q3 3 6 0 q3 3 6 0" fill="none" stroke="#5a4740" stroke-width="2.2" stroke-linecap="round"/>
        <g class="mouth-open">
          <ellipse cx="70" cy="88" rx="6.5" ry="6" fill="#b5424d" stroke="${C.line}" stroke-width="2"/>
          <ellipse cx="70" cy="91.5" rx="4" ry="2.4" fill="#ff9aa6"/>
        </g>
      </g>
    </g>

    <g class="sound" fill="none" stroke="${C.scarf}" stroke-width="3.4" stroke-linecap="round">
      <path d="M121 32 q6 7 0 14"/><path d="M128 26 q11 13 0 26"/>
    </g>
    <g class="thought" fill="#fff" stroke="${C.line}" stroke-width="1.5">
      <circle cx="109" cy="10" r="3"/><circle cx="119" cy="3" r="4"/><circle cx="131" cy="-3" r="5"/>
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
      background: ${C.scarf}; color: #fff; font-family: inherit; font-size: 13px; font-weight: 800; line-height: 1;
      padding: 4px 10px; border-radius: 999px; border: 2px solid #fff; white-space: nowrap;
      box-shadow: 0 2px 6px rgb(0 0 0 / 0.15); }

    .cat .tail { transform-box: view-box; transform-origin: 92px 134px; animation: ek-swish 2.8s ease-in-out infinite; }
    .cat .torso { transform-box: view-box; transform-origin: 70px 145px; animation: ek-breathe 3.4s ease-in-out infinite; }
    .cat .head { transform-box: view-box; transform-origin: 70px 96px; transform: rotate(-4deg); transition: transform 0.3s; }
    .cat .eye { transform-box: fill-box; transform-origin: center; animation: ek-blink 5s infinite; }
    .cat .pupils { transition: transform 0.25s;
      transform: translate(calc(var(--gx, 0) * 1px), calc(var(--gy, 0) * 1px)); }
    .cat .pupil { transform-box: fill-box; transform-origin: center; transition: transform 0.2s; }
    .cat .eyes-open { transition: opacity 0.15s; }
    .cat .eyes-happy, .cat .brows, .cat .sound, .cat .thought { opacity: 0; transition: opacity 0.2s; }
    .cat .mouth-open { transform-box: fill-box; transform-origin: center top; transform: scaleY(0); }
    .cat .paw-l { transform-box: view-box; transform-origin: 60px 144px; }

    @keyframes ek-swish { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(9deg); } }
    @keyframes ek-breathe { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.012, 1.025); } }
    @keyframes ek-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.08); } }

    /* 듣는 중: 고개를 더 갸웃 + 소리 표시 */
    .cat.listening .head { transform: rotate(-10deg); }
    .cat.listening .sound { opacity: 1; animation: ek-sound 1.1s ease-in-out infinite; }
    @keyframes ek-sound { 50% { opacity: 0.35; } }

    /* 생각 중: 위를 보며 생각 방울 */
    .cat.thinking .head { transform: rotate(5deg); }
    .cat.thinking .pupils { transform: translate(3px, -4px); }
    .cat.thinking .thought { opacity: 1; }
    .cat.thinking .thought circle { animation: ek-think 1.2s ease-in-out infinite; }
    .cat.thinking .thought circle:nth-child(2) { animation-delay: 0.2s; }
    .cat.thinking .thought circle:nth-child(3) { animation-delay: 0.4s; }
    @keyframes ek-think { 50% { opacity: 0.3; } }

    /* 말하는 중: 목소리 크기대로 입 + 살짝 끄덕 */
    .cat.speaking .mouth-closed { opacity: 0; }
    .cat.speaking .mouth-open { transform: scaleY(calc(0.2 + var(--mouth, 0) * 0.8)); }
    .cat.speaking .head { animation: ek-nod 1.6s ease-in-out infinite; }
    @keyframes ek-nod { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(-6deg) translateY(1px); } }

    /* 기분 */
    .cat.mood-happy .eyes-open { opacity: 0; }
    .cat.mood-happy .eyes-happy { opacity: 1; }
    .cat.mood-worried .brows { opacity: 1; }
    .cat.mood-worried .pupil { transform: scale(0.85); }
    .cat.mood-surprised .pupil { transform: scale(0.62); }
    .cat.mood-surprised .mouth-closed { opacity: 0; }
    .cat.mood-surprised .mouth-open { transform: scaleY(0.55); }
    .cat.mood-wave .paw-l { animation: ek-wave 0.7s ease-in-out 3; }
    @keyframes ek-wave {
      0%, 100% { transform: none; }
      25%, 75% { transform: translate(-8px, -26px) rotate(-38deg); }
      50% { transform: translate(-8px, -26px) rotate(-12deg); }
    }

    /* 막힘 감지로 먼저 말 걸 때: 깡충 */
    .cat.cheer { animation: ek-hop 0.45s ease-out 3; }
    @keyframes ek-hop { 40% { transform: translateY(-12px); } }
  `;

  // 눈이 커서 시선 이동을 조금 더 크게 (overlay.js 의 lookAt 에서 사용)
  EK.cat = { svg, css, MOODS: ["happy", "worried", "surprised", "wave"], GAZE: 4 };
})();
