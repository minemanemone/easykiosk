// 고양이 도우미 "이지" — 그림(SVG)과 움직임(CSS)
// overlay.js 가 이 그림을 가져다 씁니다. 디자인을 고칠 때는 이 파일만 보면 됩니다.
// 미리보기: 서버를 켜고 http://localhost:3000/dev/character.html
//
// 생김새: 둥글둥글한 3D(점토 피규어) 느낌의 검은 고양이. 큰 머리, 아주 큰 크림색 눈, 민트색 귀 안쪽·스카프
//
// 입체로 보이게 만드는 재료 — 각진 면이 아니라 '부드러운 그라데이션'입니다. 고칠 때 이 다섯 개를 기억하세요.
//   1. defs 의 radialGradient: 빛을 왼쪽 위에서 받는 구. 밝은 쪽(왼위) -> 어두운 쪽(오른아래).
//   2. 하이라이트(.spec): 흰 타원. 반짝이는 점 하나 + 넓게 퍼진 광택 하나.
//   3. 림라이트(.rim): 어두운 쪽 테두리를 따라 흐릿한 밝은 선. 뒤쪽 빛을 받은 느낌.
//   4. 접촉 그림자(.ao): 머리와 몸이 닿는 곳, 바닥에 깔리는 흐린 검정 타원. 떠 있지 않게 붙여줍니다.
//   5. 주둥이·볼은 '흐린 경계의 밝은 타원'으로 부풀립니다. 선을 그으면 스티커처럼 평평해집니다.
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
    furLit: "#6c6480", // 빛을 받는 쪽 털
    furMid: "#403a4c",
    furDark: "#201c28", // 그늘 쪽 털
    rim: "#9a92b4", // 뒤쪽 빛
    line: "#15121a", // 실루엣 외곽선
    eyeLit: "#fffdf1", // 크림색 눈 (빛 받는 쪽)
    eyeMid: "#f1ead0",
    eyeDark: "#cdc49d",
    pupil: "#171320",
    nose: "#ff9aa6",
    mintLit: "#c2ecca", // 귀 안쪽
    mintDark: "#6fb183",
    scarfLit: "#5bd3b2",
    scarfMid: "#35a98b",
    scarfDark: "#20796a",
    blush: "#ff8fa3",
  };
  const L = `stroke="${C.line}" stroke-width="2.6" stroke-linejoin="round"`;

  // 그라데이션 id 는 페이지의 다른 svg 와 겹치지 않게 ek- 로 시작합니다.
  const svg = `
  <svg class="cat-svg" viewBox="0 0 140 150" aria-hidden="true">
    <defs>
      <radialGradient id="ek-fur" cx="30%" cy="20%" r="92%">
        <stop offset="0%" stop-color="${C.furLit}"/>
        <stop offset="45%" stop-color="${C.furMid}"/>
        <stop offset="100%" stop-color="${C.furDark}"/>
      </radialGradient>
      <radialGradient id="ek-fur-b" cx="34%" cy="12%" r="98%">
        <stop offset="0%" stop-color="${C.furLit}"/>
        <stop offset="50%" stop-color="${C.furMid}"/>
        <stop offset="100%" stop-color="${C.furDark}"/>
      </radialGradient>
      <linearGradient id="ek-limb" x1="0%" y1="0%" x2="100%" y2="60%">
        <stop offset="0%" stop-color="${C.furMid}"/>
        <stop offset="100%" stop-color="${C.furDark}"/>
      </linearGradient>
      <radialGradient id="ek-eye" cx="34%" cy="26%" r="86%">
        <stop offset="0%" stop-color="${C.eyeLit}"/>
        <stop offset="55%" stop-color="${C.eyeMid}"/>
        <stop offset="100%" stop-color="${C.eyeDark}"/>
      </radialGradient>
      <radialGradient id="ek-pupil" cx="38%" cy="28%" r="90%">
        <stop offset="0%" stop-color="#3a3350"/>
        <stop offset="60%" stop-color="${C.pupil}"/>
        <stop offset="100%" stop-color="#0b0910"/>
      </radialGradient>
      <radialGradient id="ek-mint" cx="35%" cy="25%" r="90%">
        <stop offset="0%" stop-color="${C.mintLit}"/>
        <stop offset="100%" stop-color="${C.mintDark}"/>
      </radialGradient>
      <linearGradient id="ek-scarf" x1="10%" y1="0%" x2="90%" y2="100%">
        <stop offset="0%" stop-color="${C.scarfLit}"/>
        <stop offset="55%" stop-color="${C.scarfMid}"/>
        <stop offset="100%" stop-color="${C.scarfDark}"/>
      </linearGradient>
      <linearGradient id="ek-tail" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${C.furDark}"/>
        <stop offset="55%" stop-color="${C.furMid}"/>
        <stop offset="100%" stop-color="${C.furLit}"/>
      </linearGradient>
      <filter id="ek-soft" x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="3"/>
      </filter>
      <filter id="ek-soft2" x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="1.6"/>
      </filter>
    </defs>

    <ellipse class="ao" cx="76" cy="147" rx="38" ry="4" fill="#000" opacity=".22" filter="url(#ek-soft)"/>

    <g class="tail">
      <path d="M92 134 C121 140 134 121 129 101 C127 91 119 87 114 92" fill="none" stroke="${C.line}"
        stroke-width="15" stroke-linecap="round"/>
      <path d="M92 134 C121 140 134 121 129 101 C127 91 119 87 114 92" fill="none" stroke="url(#ek-tail)"
        stroke-width="11" stroke-linecap="round"/>
      <path class="rim" d="M100 137 C122 137 132 119 128 102" fill="none" stroke="${C.rim}" stroke-width="2.4"
        stroke-linecap="round" opacity=".5" filter="url(#ek-soft2)"/>
    </g>

    <g class="torso">
      <ellipse cx="70" cy="120" rx="32" ry="25" fill="url(#ek-fur-b)" ${L}/>
      <path class="rim" d="M96 106 q8 16 -4 29" fill="none" stroke="${C.rim}" stroke-width="2.6"
        stroke-linecap="round" opacity=".45" filter="url(#ek-soft2)"/>
      <ellipse class="spec" cx="57" cy="105" rx="13" ry="6" fill="#fff" opacity=".14" filter="url(#ek-soft)"
        transform="rotate(-18 57 105)"/>

      <rect x="71" y="118" width="17" height="27" rx="8.5" fill="url(#ek-limb)" ${L}/>
      <g class="paw-l"><rect x="52" y="118" width="17" height="27" rx="8.5" fill="url(#ek-limb)" ${L}/></g>

      <!-- 머리가 몸통에 드리우는 그림자 -->
      <ellipse class="ao" cx="70" cy="100" rx="27" ry="9" fill="#000" opacity=".4" filter="url(#ek-soft)"/>

      <path d="M46 94 Q70 107 94 94 L93 102 Q70 116 47 102 Z" fill="url(#ek-scarf)" ${L}/>
      <path d="M63 106 Q70 110 77 106 L70 122 Z" fill="${C.scarfDark}" ${L}/>

      <g class="head">
        <g ${L}>
          <path d="M33 36 Q33 2 36 2 Q40 2 64 20 Q48 28 33 36 Z" fill="url(#ek-fur)"/>
          <path d="M41 29 Q41 12 43 12 Q46 13 56 21 Q48 25 41 29 Z" fill="url(#ek-mint)" stroke="none"/>
          <path d="M107 36 Q107 2 104 2 Q100 2 76 20 Q92 28 107 36 Z" fill="${C.furMid}"/>
          <path d="M99 29 Q99 12 97 12 Q94 13 84 21 Q92 25 99 29 Z" fill="${C.mintDark}" stroke="none"/>
        </g>

        <ellipse cx="70" cy="58" rx="47" ry="42" fill="url(#ek-fur)" ${L}/>
        <!-- 어두운 쪽 테두리를 따라 흐르는 뒤쪽 빛 -->
        <path class="rim" d="M112 38 q10 24 -8 48 q-12 15 -30 17" fill="none" stroke="${C.rim}" stroke-width="3"
          stroke-linecap="round" opacity=".55" filter="url(#ek-soft2)"/>
        <!-- 광택: 넓게 퍼진 것 + 또렷한 점 -->
        <ellipse class="spec" cx="44" cy="28" rx="19" ry="11" fill="#fff" opacity=".17" filter="url(#ek-soft)"
          transform="rotate(-26 44 28)"/>
        <ellipse class="spec" cx="40" cy="24" rx="7" ry="4" fill="#fff" opacity=".3" filter="url(#ek-soft2)"
          transform="rotate(-26 40 24)"/>

        <ellipse cx="32" cy="80" rx="7" ry="4.2" fill="${C.blush}" opacity=".4" filter="url(#ek-soft2)"/>
        <ellipse cx="108" cy="80" rx="7" ry="4.2" fill="${C.blush}" opacity=".3" filter="url(#ek-soft2)"/>

        <g class="eyes-open">
          <g class="eye">
            <circle cx="50" cy="60" r="20.5" fill="url(#ek-eye)" ${L}/>
            <path d="M33 50 q17 -12 34 0" fill="none" stroke="#b9ae85" stroke-width="4" stroke-linecap="round"
              opacity=".45" filter="url(#ek-soft2)"/>
            <g class="pupils">
              <ellipse class="pupil" cx="50" cy="60" rx="12" ry="15" fill="url(#ek-pupil)"/>
              <ellipse cx="54.5" cy="52.5" rx="3.6" ry="3" fill="#fff" opacity=".92"
                transform="rotate(-20 54.5 52.5)"/>
              <circle cx="45" cy="66" r="2" fill="#fff" opacity=".35"/>
            </g>
          </g>
          <g class="eye">
            <circle cx="90" cy="60" r="20.5" fill="url(#ek-eye)" ${L}/>
            <path d="M73 50 q17 -12 34 0" fill="none" stroke="#b9ae85" stroke-width="4" stroke-linecap="round"
              opacity=".45" filter="url(#ek-soft2)"/>
            <g class="pupils">
              <ellipse class="pupil" cx="90" cy="60" rx="12" ry="15" fill="url(#ek-pupil)"/>
              <ellipse cx="94.5" cy="52.5" rx="3.6" ry="3" fill="#fff" opacity=".92"
                transform="rotate(-20 94.5 52.5)"/>
              <circle cx="85" cy="66" r="2" fill="#fff" opacity=".35"/>
            </g>
          </g>
        </g>
        <g class="eyes-happy" fill="none" stroke="${C.eyeMid}" stroke-width="6" stroke-linecap="round">
          <path d="M36 64 q14 -16 28 0"/><path d="M76 64 q14 -16 28 0"/>
        </g>
        <g class="brows" stroke="${C.eyeMid}" stroke-width="3.5" stroke-linecap="round">
          <path d="M37 35 l14 -5"/><path d="M103 35 l-14 -5"/>
        </g>

        <!-- 주둥이: 선 없이 흐린 밝은 타원으로 앞으로 부풀립니다 -->
        <ellipse class="spec" cx="70" cy="82" rx="20" ry="13" fill="${C.furLit}" opacity=".5" filter="url(#ek-soft)"/>
        <ellipse class="spec" cx="66" cy="78" rx="9" ry="5" fill="#fff" opacity=".12" filter="url(#ek-soft)"/>
        <path d="M63 77 Q70 75 77 77 Q70 85 63 77 Z" fill="${C.nose}" stroke="${C.line}" stroke-width="1.6"
          stroke-linejoin="round"/>

        <path class="mouth-closed" d="M64 86 q3 3 6 0 q3 3 6 0" fill="none" stroke="#efe4c9" stroke-width="2.4"
          stroke-linecap="round"/>
        <g class="mouth-open">
          <ellipse cx="70" cy="88" rx="6.8" ry="6.2" fill="#b5424d" stroke="${C.line}" stroke-width="2"/>
          <ellipse cx="70" cy="91.5" rx="4" ry="2.4" fill="${C.nose}"/>
        </g>
      </g>
    </g>

    <g class="sound" fill="none" stroke="${C.scarfMid}" stroke-width="3.4" stroke-linecap="round">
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
      background: ${C.scarfMid}; color: #fff; font-family: inherit; font-size: 13px; font-weight: 800; line-height: 1;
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
