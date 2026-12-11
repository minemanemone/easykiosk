// 든든버거 메뉴·선택사항 데이터 — 화면(브라우저)과 사진 생성 도구(tools/)가 함께 사용합니다.
// DOM을 쓰지 않는 순수 데이터 모듈로 유지해야 다른 곳에서도 import 할 수 있습니다.
// 실제 프랜차이즈 키오스크의 "구조"(필수 선택 묶음, 세트 업그레이드, 토핑)를 본떴고,
// 상호·상표는 쓰지 않습니다.

export const STORE_NAME = "든든버거";

export const CATEGORIES = [
  { id: "rec", name: "추천메뉴" },
  { id: "burger", name: "버거" },
  { id: "dessert", name: "디저트/치킨" },
  { id: "drink", name: "음료/커피" },
  { id: "event", name: "행사메뉴" },
];

// 언어 버튼 (실제로 바뀌지는 않고, 한국어만 제공합니다)
export const LANGS = [
  { id: "ko", name: "한국어" },
  { id: "en", name: "ENG" },
  { id: "zh", name: "中国語" },
  { id: "ja", name: "日本語" },
  { id: "th", name: "ภาษาไทย" },
  { id: "vi", name: "Tiếng Việt" },
];

// ── 선택사항 묶음 ──────────────────────────────────
// req: 필수 선택, max: 고를 수 있는 개수, setOnly: "세트"를 골랐을 때만 나타남
const BUN = {
  id: "bun", name: "빵 업그레이드", req: true, max: 1,
  opts: [
    { id: "mozza", name: "모짜번", price: 1000, emoji: "🧀" },
    { id: "butter", name: "버터번", price: 500, emoji: "🍞" },
    { id: "plain", name: "변경안함", price: 0, emoji: "🍔" },
  ],
};
const SET = {
  id: "set", name: "세트 선택", req: true, max: 1,
  opts: [
    { id: "single", name: "버거만", price: 0, emoji: "🍔" },
    { id: "combo", name: "세트", price: 2100, emoji: "🍟" },
  ],
};
const SET_SIDE = {
  id: "side", name: "세트 디저트", req: true, max: 1, setOnly: true,
  opts: [
    { id: "potato", name: "포테이토", price: 0, emoji: "🍟" },
    { id: "potatoL", name: "포테이토 (L)", price: 500, emoji: "🍟" },
    { id: "seasoned", name: "양념감자", price: 600, emoji: "🍠" },
    { id: "cheesestick2", name: "치즈스틱", price: 800, emoji: "🧀" },
    { id: "longstick", name: "롱치즈스틱", price: 400, emoji: "🥖" },
    { id: "nugget2", name: "치킨너겟", price: 1200, emoji: "🍗" },
    { id: "slaw", name: "코울슬로", price: 0, emoji: "🥗" },
  ],
};
const SET_DRINK = {
  id: "drink", name: "세트 드링크", req: true, max: 1, setOnly: true,
  opts: [
    { id: "colaR", name: "콜라 (R)", price: 0, emoji: "🥤" },
    { id: "ciderR", name: "사이다 (R)", price: 0, emoji: "🫧" },
    { id: "zeroR", name: "제로콜라 (R)", price: 0, emoji: "🥤" },
    { id: "colaL", name: "콜라 (L)", price: 200, emoji: "🥤" },
    { id: "ciderL", name: "사이다 (L)", price: 200, emoji: "🫧" },
    { id: "icetea", name: "아이스티 (R)", price: 400, emoji: "🧊" },
    { id: "soda", name: "소다수 (R)", price: 400, emoji: "🫧", soldout: true },
    { id: "lemonade", name: "레몬에이드 (R)", price: 800, emoji: "🍋" },
    { id: "matcha", name: "말차라떼", price: 1500, emoji: "🍵" },
  ],
};
const TOPPING = {
  id: "topping", name: "토핑 선택", req: false, max: 5,
  opts: [
    { id: "egg", name: "반숙계란토핑", price: 1100, emoji: "🍳" },
    { id: "cheeseT", name: "치즈토핑", price: 800, emoji: "🧀" },
    { id: "tomato", name: "토마토토핑", price: 600, emoji: "🍅" },
    { id: "bacon", name: "베이컨토핑", price: 700, emoji: "🥓" },
    { id: "patty", name: "비프패티토핑", price: 2200, emoji: "🥩" },
  ],
};
const BURGER_OPTS = [BUN, SET, SET_SIDE, SET_DRINK, TOPPING];
const SAUCE = {
  id: "sauce", name: "소스 선택", req: true, max: 1,
  opts: [
    { id: "honey", name: "허니머스터드", price: 0, emoji: "🍯" },
    { id: "chilli", name: "스위트칠리", price: 0, emoji: "🌶️" },
    { id: "ketchup", name: "케찹", price: 0, emoji: "🍅" },
  ],
};
// 따뜻하게/차갑게 — 말한 것과 다른 버튼을 누르기 쉬운 자리입니다
const TEMP = {
  id: "temp", name: "온도 선택", req: true, max: 1,
  opts: [
    { id: "hot", name: "HOT", price: 0, emoji: "♨️" },
    { id: "ice", name: "ICE", price: 300, emoji: "🧊" },
  ],
};
const SIZE = {
  id: "size", name: "사이즈 선택", req: true, max: 1,
  opts: [
    { id: "R", name: "레귤러 (R)", price: 0, emoji: "🥤" },
    { id: "L", name: "라지 (L)", price: 500, emoji: "🥤" },
  ],
};

// photo: 사진 파일 이름(img/<photo>.webp). 없으면 id 를 씁니다.
export const MENU = [
  { id: "bulgogi", cats: ["rec", "burger"], name: "불고기버거", price: 4500, desc: "달콤한 불고기 소스", badge: "인기", opts: BURGER_OPTS },
  { id: "cheese", cats: ["rec", "burger"], name: "치즈버거", price: 4800, desc: "고소한 치즈 두 장", opts: BURGER_OPTS },
  { id: "chicken", cats: ["rec", "burger"], name: "치킨버거", price: 5200, desc: "바삭한 닭가슴살", opts: BURGER_OPTS },
  { id: "shrimp", cats: ["rec", "burger"], name: "새우버거", price: 5000, desc: "통새우 패티", badge: "NEW", opts: BURGER_OPTS },
  { id: "bulgogi-d", cats: ["burger"], photo: "bulgogi", name: "더블불고기버거", price: 6900, desc: "패티 두 장", opts: BURGER_OPTS },
  { id: "cheese-d", cats: ["burger"], photo: "cheese", name: "더블치즈버거", price: 7200, desc: "치즈 네 장", opts: BURGER_OPTS },
  { id: "chicken-s", cats: ["burger"], photo: "chicken", name: "핫스파이시치킨버거", price: 5900, desc: "매콤한 양념", opts: BURGER_OPTS },
  { id: "fries", cats: ["rec", "dessert"], name: "감자튀김", price: 2000, desc: "갓 튀긴 감자", badge: "인기", opts: [SIZE] },
  { id: "nugget", cats: ["dessert"], name: "치킨너겟", price: 2500, desc: "5조각", opts: [SAUCE] },
  { id: "cheesestick", cats: ["dessert"], name: "치즈스틱", price: 2300, desc: "2조각" },
  { id: "icecream", cats: ["dessert"], name: "아이스크림", price: 1000, desc: "부드러운 바닐라" },
  { id: "pie", cats: ["dessert"], name: "애플파이", price: 1800, desc: "따끈한 사과 파이" },
  { id: "cola", cats: ["drink"], name: "콜라", price: 1800, desc: "시원한 탄산음료", opts: [SIZE] },
  { id: "cider", cats: ["drink"], name: "사이다", price: 1800, desc: "시원한 탄산음료", opts: [SIZE] },
  { id: "zero", cats: ["drink"], name: "제로콜라", price: 1800, desc: "설탕 없는 콜라", opts: [SIZE] },
  { id: "coffee", cats: ["drink"], name: "아메리카노", price: 2000, desc: "따뜻하게 / 차갑게", opts: [TEMP, SIZE] },
  { id: "latte", cats: ["drink"], photo: "coffee", name: "카페라떼", price: 2800, desc: "따뜻하게 / 차갑게", opts: [TEMP, SIZE] },
  // 행사메뉴 — 사진은 위 메뉴 것을 그대로 씁니다 (photo)
  { id: "evt-mozza", cats: ["rec", "event"], photo: "cheese", name: "모짜 더블세트", price: 12500, desc: "모짜번 치즈버거 + 치즈스틱 + 콜라", badge: "행사", opts: [SET_SIDE, SET_DRINK] },
  { id: "evt-speed", cats: ["event"], photo: "bulgogi", name: "스피드 불고기세트", price: 10800, desc: "불고기버거 + 포테이토 + 콜라", badge: "행사", opts: [SET_SIDE, SET_DRINK] },
  { id: "evt-pack", cats: ["event"], photo: "shrimp", name: "든든 4인팩", price: 23900, desc: "버거 4개 + 포테이토 2개 + 음료 4잔", badge: "행사" },
];

// 사진 생성 도구(tools/make-menu-photos.mjs)가 쓰는 목록 — 세트 음료의 사진
export const SET_DRINKS = [
  { id: "cola", name: "콜라" },
  { id: "cider", name: "사이다" },
  { id: "zero", name: "제로콜라" },
];

export const PAYMENT_METHODS = [
  { id: "discount", name: "할인", emoji: "🎫", kind: "sub" },
  { id: "point", name: "포인트 적립", emoji: "⭐", kind: "sub" },
  { id: "cash", name: "현금", emoji: "💵", kind: "pay" },
  { id: "card", name: "신용카드", emoji: "💳", kind: "pay" },
];

export const TIME_LIMIT = 60; // 초 — 실제 매장 기계도 1분 안팎입니다
export const COUPON_SECONDS = 8; // 쿠폰 광고 창의 "확인(8)" 카운트다운

export const findMenu = (id) => MENU.find((m) => m.id === id);
export const photoOf = (m) => `img/${m.photo ?? m.id}.webp`;
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;
