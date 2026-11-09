// 키오스크 "기계" 틀 — .kiosk 를 기계 테두리로 감싸고, 창 크기에 맞게 통째로 확대·축소합니다.
// (시연용 하드웨어 흉내일 뿐, 키오스크 화면 동작과는 상관없습니다)
const kiosk = document.querySelector(".kiosk");
const device = document.createElement("div");
device.className = "device";
kiosk.before(device);
device.append(kiosk);
device.insertAdjacentHTML(
  "beforeend",
  `<div class="chin" aria-hidden="true">
    <div class="chin-part"><div class="slot card"></div>카드 투입구</div>
    <div class="chin-part"><div class="nfc">))))</div>교통카드 · 삼성페이</div>
    <div class="chin-part"><div class="slot receipt"></div>영수증</div>
  </div>`,
);

function fit() {
  const margin = 16;
  const s = Math.min((innerWidth - margin * 2) / device.offsetWidth, (innerHeight - margin * 2) / device.offsetHeight);
  device.style.setProperty("--s", s.toFixed(4));
}
addEventListener("resize", fit);
fit();
