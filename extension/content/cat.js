// 고양이 도우미 "이지" — 그림(SVG)과 움직임(CSS)
// overlay.js 가 이 그림을 가져다 씁니다. 디자인을 고칠 때는 이 파일만 보면 됩니다.
// 미리보기: 서버를 켜고 http://localhost:3000/dev/character.html
//
// 부품(class)            움직임
//   .tail               꼬리 살랑 (항상)
//   .torso              숨쉬기 (항상)
//   .head               듣는 중 고개 갸웃, 말할 때 끄덕
//   .eye                눈 깜빡 (항상)
//   .pupils             눈동자 방향 (--gx, --gy: -3 ~ 3)
//   .mouth-open         말할 때 입 크기 (--mouth: 0 ~ 1)
//   .paw-l              앞발 흔들기 (mood-wave)
//
// 상태(class): idle / listening / thinking / speaking
// 기분(class): mood-happy / mood-worried / mood-surprised / mood-wave
(() => {
  const EK = (globalThis.EK ??= {});

  const C = {
    fur: "#f6a945",
    furLight: "#ffc76f",
    furDark: "#e2852c",
    cream: "#fff4e2",
    creamLine: "#efc58f",
    ink: "#2a1f17",
    pink: "#ee7d86",
    innerEar: "#ffc4c4",
    scarf: "#2e9c96",
    scarfDark: "#23807b",
  };

  const svg = `
  <svg class="cat-svg" viewBox="0 0 140 150" aria-hidden="true">
    <defs>
      <radialGradient id="ek-fur-head" cx="38%" cy="28%" r="80%">
        <stop offset="0" stop-color="${C.furLight}"/><stop offset="1" stop-color="${C.fur}"/>
      </radialGradient>
      <linearGradient id="ek-fur-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${C.fur}"/><stop offset="1" stop-color="#ec9536"/>
      </linearGradient>
    </defs>

    <ellipse cx="70" cy="147" rx="42" ry="3.5" fill="#000" opacity=".14"/>

    <g class="tail">
      <path d="M98 137 C126 136 134 110 121 96" fill="none" stroke="${C.fur}" stroke-width="11" stroke-linecap="round"/>
      <path d="M127 116 l7 1.5 M124 106 l7 -1" stroke="${C.furDark}" stroke-width="3" stroke-linecap="round"/>
    </g>

    <g class="torso">
      <path d="M37 141 C33 112 46 93 70 93 C94 93 107 112 103 141 Z" fill="url(#ek-fur-body)"/>
      <path d="M55 141 C53 121 60 106 70 106 C80 106 87 121 85 141 Z" fill="${C.cream}"/>
      <path d="M40 124 l7 1 M39 132 l7 0 M100 124 l-7 1 M101 132 l-7 0" stroke="${C.furDark}" stroke-width="2.6" stroke-linecap="round" opacity=".7"/>

      <path d="M44 96 Q70 112 96 96 L95 104 Q70 121 45 104 Z" fill="${C.scarf}"/>
      <path d="M62 108 L78 108 L70 125 Z" fill="${C.scarfDark}"/>
      <circle cx="70" cy="109" r="3.2" fill="${C.scarfDark}"/>

      <g class="paw-r">
        <ellipse cx="86" cy="140" rx="12" ry="8" fill="${C.cream}" stroke="${C.creamLine}" stroke-width="1.5"/>
        <path d="M82 137 v4 M86 136 v5 M90 137 v4" stroke="${C.creamLine}" stroke-width="1.4" stroke-linecap="round"/>
      </g>
      <g class="paw-l">
        <ellipse cx="54" cy="140" rx="12" ry="8" fill="${C.cream}" stroke="${C.creamLine}" stroke-width="1.5"/>
        <path d="M50 137 v4 M54 136 v5 M58 137 v4" stroke="${C.creamLine}" stroke-width="1.4" stroke-linecap="round"/>
      </g>

      <g class="head">
        <g stroke-linejoin="round">
          <path d="M30 46 L36 8 L63 29 Z" fill="${C.fur}" stroke="${C.fur}" stroke-width="5"/>
          <path d="M38 38 L41 19 L55 31 Z" fill="${C.innerEar}"/>
          <path d="M110 46 L104 8 L77 29 Z" fill="${C.fur}" stroke="${C.fur}" stroke-width="5"/>
          <path d="M102 38 L99 19 L85 31 Z" fill="${C.innerEar}"/>
        </g>
        <ellipse cx="70" cy="60" rx="47" ry="38" fill="url(#ek-fur-head)"/>
        <path d="M70 23 v10 M59 25 l2.5 9 M81 25 l-2.5 9" stroke="${C.furDark}" stroke-width="4" stroke-linecap="round"/>
        <path d="M24 58 h8 M25 66 h7 M116 58 h-8 M115 66 h-7" stroke="${C.furDark}" stroke-width="3" stroke-linecap="round"/>

        <circle cx="61" cy="75" r="12.5" fill="${C.cream}"/>
        <circle cx="79" cy="75" r="12.5" fill="${C.cream}"/>
        <ellipse cx="70" cy="84" rx="10" ry="6" fill="${C.cream}"/>
        <ellipse cx="36" cy="73" rx="7" ry="4.5" fill="#ff8f8f" opacity=".5"/>
        <ellipse cx="104" cy="73" rx="7" ry="4.5" fill="#ff8f8f" opacity=".5"/>

        <g class="eyes-open">
          <g class="pupils">
            <g class="eye">
              <ellipse cx="51" cy="58" rx="7" ry="9" fill="${C.ink}"/>
              <circle cx="53.6" cy="54.4" r="2.7" fill="#fff"/><circle cx="49" cy="61.5" r="1.2" fill="#fff" opacity=".8"/>
            </g>
            <g class="eye">
              <ellipse cx="89" cy="58" rx="7" ry="9" fill="${C.ink}"/>
              <circle cx="91.6" cy="54.4" r="2.7" fill="#fff"/><circle cx="87" cy="61.5" r="1.2" fill="#fff" opacity=".8"/>
            </g>
          </g>
        </g>
        <g class="eyes-happy" fill="none" stroke="${C.ink}" stroke-width="3.6" stroke-linecap="round">
          <path d="M43 60 q8 -9 16 0"/><path d="M81 60 q8 -9 16 0"/>
        </g>
        <g class="brows" stroke="${C.furDark}" stroke-width="3" stroke-linecap="round">
          <path d="M43 46 l13 -4"/><path d="M97 46 l-13 -4"/>
        </g>

        <path d="M65 70 h10 q-5 6.5 -5 6.5 q0 0 -5 -6.5 z" fill="${C.pink}" stroke="${C.pink}" stroke-width="1.5" stroke-linejoin="round"/>
        <path class="mouth-closed" d="M70 76.5 v3 M62 79.5 q4 4 8 0 q4 4 8 0" fill="none" stroke="#6b3a2a" stroke-width="2.4" stroke-linecap="round"/>
        <g class="mouth-open">
          <ellipse cx="70" cy="84" rx="7" ry="6.5" fill="#7a2f2f"/>
          <ellipse cx="70" cy="88" rx="4.5" ry="2.6" fill="#ff8a8a"/>
        </g>

        <g stroke="#c07a3a" stroke-width="1.6" stroke-linecap="round" opacity=".6">
          <path d="M18 71 l15 2 M19 80 l14 -2 M122 71 l-15 2 M121 80 l-14 -2"/>
        </g>
      </g>
    </g>

    <g class="sound" fill="none" stroke="${C.fur}" stroke-width="3.2" stroke-linecap="round">
      <path d="M121 36 q6 7 0 14"/><path d="M128 30 q11 13 0 26"/>
    </g>
    <g class="thought" fill="#fff" stroke="${C.creamLine}" stroke-width="1.5">
      <circle cx="108" cy="16" r="3"/><circle cx="118" cy="9" r="4"/><circle cx="130" cy="4" r="5"/>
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

    .cat .tail { transform-box: view-box; transform-origin: 98px 137px; animation: ek-swish 2.8s ease-in-out infinite; }
    .cat .torso { transform-box: view-box; transform-origin: 70px 141px; animation: ek-breathe 3.4s ease-in-out infinite; }
    .cat .head { transform-box: view-box; transform-origin: 70px 96px; transition: transform 0.3s; }
    .cat .eye { transform-box: fill-box; transform-origin: center; animation: ek-blink 5s infinite; }
    .cat .eye + .eye { animation-delay: 0.04s; }
    .cat .pupils { transition: transform 0.25s;
      transform: translate(calc(var(--gx, 0) * 1px), calc(var(--gy, 0) * 1px)); }
    .cat .eyes-open { transform-box: fill-box; transform-origin: center; transition: transform 0.2s, opacity 0.15s; }
    .cat .eyes-happy, .cat .brows, .cat .sound, .cat .thought { opacity: 0; transition: opacity 0.2s; }
    .cat .mouth-open { transform-box: fill-box; transform-origin: center top; transform: scaleY(0); }
    .cat .paw-l { transform-box: view-box; transform-origin: 54px 140px; }

    @keyframes ek-swish { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(9deg); } }
    @keyframes ek-breathe { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.012, 1.025); } }
    @keyframes ek-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }

    /* 듣는 중: 고개 갸웃 + 소리 표시 */
    .cat.listening .head { transform: rotate(-7deg); }
    .cat.listening .sound { opacity: 1; animation: ek-sound 1.1s ease-in-out infinite; }
    @keyframes ek-sound { 50% { opacity: 0.35; } }

    /* 생각 중: 위를 보며 생각 방울 */
    .cat.thinking .head { transform: rotate(4deg); }
    .cat.thinking .pupils { transform: translate(2px, -3px); }
    .cat.thinking .thought { opacity: 1; }
    .cat.thinking .thought circle { animation: ek-think 1.2s ease-in-out infinite; }
    .cat.thinking .thought circle:nth-child(2) { animation-delay: 0.2s; }
    .cat.thinking .thought circle:nth-child(3) { animation-delay: 0.4s; }
    @keyframes ek-think { 50% { opacity: 0.3; } }

    /* 말하는 중: 목소리 크기대로 입 + 살짝 끄덕 */
    .cat.speaking .mouth-closed { opacity: 0; }
    .cat.speaking .mouth-open { transform: scaleY(calc(0.2 + var(--mouth, 0) * 0.8)); }
    .cat.speaking .head { animation: ek-nod 1.6s ease-in-out infinite; }
    @keyframes ek-nod { 50% { transform: rotate(-2deg) translateY(1px); } }

    /* 기분 */
    .cat.mood-happy .eyes-open { opacity: 0; }
    .cat.mood-happy .eyes-happy { opacity: 1; }
    .cat.mood-worried .brows { opacity: 1; }
    .cat.mood-worried .eyes-open { transform: scale(0.92); }
    .cat.mood-surprised .eyes-open { transform: scale(1.14); }
    .cat.mood-surprised .mouth-closed { opacity: 0; }
    .cat.mood-surprised .mouth-open { transform: scaleY(0.55); }
    .cat.mood-wave .paw-l { animation: ek-wave 0.7s ease-in-out 3; }
    @keyframes ek-wave {
      0%, 100% { transform: none; }
      25%, 75% { transform: translate(-12px, -44px) rotate(-22deg); }
      50% { transform: translate(-12px, -44px) rotate(8deg); }
    }

    /* 막힘 감지로 먼저 말 걸 때: 깡충 */
    .cat.cheer { animation: ek-hop 0.45s ease-out 3; }
    @keyframes ek-hop { 40% { transform: translateY(-12px); } }
  `;

  EK.cat = { svg, css, MOODS: ["happy", "worried", "surprised", "wave"] };
})();
