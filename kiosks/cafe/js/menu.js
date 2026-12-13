// 하루커피 메뉴 데이터
// opts: 이 메뉴에서 고르는 선택사항
//   temp  — HOT/ICE 선택 ("ice" 면 ICE ONLY)
//   size  — Regular / Large / X-Large
//   shot  — 샷 추가
//   syrup — 시럽 추가

export const STORE = { name: "하루커피", en: "HARU COFFEE" };

export const CATEGORIES = [
  { id: "best", name: "추천" },
  { id: "coffee", name: "커피" },
  { id: "latte", name: "라떼" },
  { id: "tea", name: "티·에이드" },
  { id: "smoothie", name: "스무디" },
  { id: "dessert", name: "디저트" },
];

const COFFEE = { temp: true, size: true, shot: true, syrup: true };
const LATTE = { temp: true, size: true, syrup: true };
const TEA = { temp: true, size: true };
const ICE_ONLY = { temp: "ice", size: true };
const NONE = {};

export const MENU = [
  { id: "pumpkin", cats: ["best", "latte"], name: "단호박 라떼", en: "Sweet Pumpkin Latte", price: 5200, emoji: "🎃", tag: "NEW", opts: LATTE },
  { id: "einspanner", cats: ["best", "coffee"], name: "아인슈페너", en: "Einspänner", price: 5000, emoji: "☕", tag: "BEST", opts: { temp: "ice", size: true, shot: true } },
  { id: "vanilla", cats: ["best", "latte"], name: "바닐라 라떼", en: "Vanilla Latte", price: 4800, emoji: "🥛", tag: "BEST", opts: LATTE },
  { id: "strawberry-sm", cats: ["best", "smoothie"], name: "딸기 스무디", en: "Strawberry Smoothie", price: 5500, emoji: "🍓", opts: ICE_ONLY },

  { id: "americano", cats: ["coffee"], name: "아메리카노", en: "Americano", price: 3500, emoji: "☕", tag: "BEST", opts: COFFEE },
  { id: "cafelatte", cats: ["coffee"], name: "카페라떼", en: "Caffè Latte", price: 4300, emoji: "🥛", opts: COFFEE },
  { id: "cappuccino", cats: ["coffee"], name: "카푸치노", en: "Cappuccino", price: 4300, emoji: "☕", opts: COFFEE },
  { id: "coldbrew", cats: ["coffee"], name: "콜드브루", en: "Cold Brew", price: 4500, emoji: "🧊", opts: { temp: "ice", size: true, shot: true } },
  { id: "espresso", cats: ["coffee"], name: "에스프레소", en: "Espresso", price: 3000, emoji: "☕", opts: { shot: true } },
  { id: "caramel", cats: ["coffee"], name: "카라멜 마키아토", en: "Caramel Macchiato", price: 4900, emoji: "🍮", opts: COFFEE },
  { id: "hazelnut", cats: ["coffee"], name: "헤이즐넛 아메리카노", en: "Hazelnut Americano", price: 4000, emoji: "🌰", opts: COFFEE },
  { id: "decaf", cats: ["coffee"], name: "디카페인 아메리카노", en: "Decaf Americano", price: 4000, emoji: "☕", opts: COFFEE },

  { id: "greentea", cats: ["latte"], name: "녹차 라떼", en: "Green Tea Latte", price: 4800, emoji: "🍵", opts: LATTE },
  { id: "sweetpotato", cats: ["latte"], name: "고구마 라떼", en: "Sweet Potato Latte", price: 4800, emoji: "🍠", opts: LATTE },
  { id: "choco", cats: ["latte"], name: "초코 라떼", en: "Chocolate Latte", price: 4500, emoji: "🍫", opts: LATTE },
  { id: "strawberry-la", cats: ["latte"], name: "딸기 라떼", en: "Strawberry Latte", price: 5000, emoji: "🍓", opts: { temp: "ice", size: true } },

  { id: "yuja", cats: ["tea"], name: "유자차", en: "Citron Tea", price: 4000, emoji: "🍋", opts: TEA },
  { id: "chamomile", cats: ["tea"], name: "캐모마일", en: "Chamomile", price: 3800, emoji: "🌼", opts: TEA },
  { id: "lemonade", cats: ["tea"], name: "레몬에이드", en: "Lemonade", price: 4800, emoji: "🍋", opts: ICE_ONLY },
  { id: "grapefruit", cats: ["tea"], name: "자몽에이드", en: "Grapefruit Ade", price: 4800, emoji: "🍊", opts: ICE_ONLY },
  { id: "peach", cats: ["tea"], name: "복숭아 아이스티", en: "Peach Iced Tea", price: 4000, emoji: "🍑", opts: ICE_ONLY },

  { id: "mango", cats: ["smoothie"], name: "망고 스무디", en: "Mango Smoothie", price: 5500, emoji: "🥭", opts: ICE_ONLY },
  { id: "yogurt", cats: ["smoothie"], name: "플레인 요거트 스무디", en: "Yogurt Smoothie", price: 5300, emoji: "🥣", opts: ICE_ONLY },
  { id: "blueberry", cats: ["smoothie"], name: "블루베리 요거트", en: "Blueberry Yogurt", price: 5500, emoji: "🫐", opts: ICE_ONLY },

  { id: "cheesecake", cats: ["dessert"], name: "뉴욕 치즈케이크", en: "Cheesecake", price: 5500, emoji: "🍰", opts: NONE, dessert: true },
  { id: "tiramisu", cats: ["dessert"], name: "티라미수", en: "Tiramisu", price: 5800, emoji: "🍮", opts: NONE, dessert: true },
  { id: "croffle", cats: ["dessert"], name: "크로플", en: "Croffle", price: 4500, emoji: "🧇", tag: "BEST", opts: NONE, dessert: true },
  { id: "macaron", cats: ["dessert"], name: "마카롱", en: "Macaron", price: 2500, emoji: "🍬", opts: NONE, dessert: true },
  { id: "saltbread", cats: ["dessert"], name: "소금빵", en: "Salt Bread", price: 3200, emoji: "🥐", tag: "NEW", opts: NONE, dessert: true },
  { id: "cookie", cats: ["dessert"], name: "초코칩 쿠키", en: "Choco Cookie", price: 2800, emoji: "🍪", opts: NONE, dessert: true },
];

export const SIZES = [
  { id: "R", name: "Regular", extra: 0 },
  { id: "L", name: "Large", extra: 500 },
  { id: "XL", name: "X-Large", extra: 1000 },
];
export const SYRUPS = [
  { id: "none", name: "선택 안 함", extra: 0 },
  { id: "vanilla", name: "바닐라", extra: 500 },
  { id: "hazelnut", name: "헤이즐넛", extra: 500 },
  { id: "caramel", name: "카라멜", extra: 500 },
];
export const ICE_LEVELS = ["적게", "보통", "많이"];
export const SHOT_PRICE = 500;

// 음료를 담으면 뜨는 "함께 드시면 좋은 디저트" 광고 창
export const UPSELL = ["croffle", "cheesecake", "saltbread"];
export const UPSELL_DISCOUNT = 500;

export const PAY_METHODS = [
  { id: "card", name: "신용/체크카드", emoji: "💳" },
  { id: "qr", name: "QR 간편결제", emoji: "🟡" },
  { id: "mobile", name: "모바일 상품권", emoji: "🟢" },
  { id: "coupon", name: "쿠폰/기프티콘", emoji: "🎟️" },
];

export const findMenu = (id) => MENU.find((m) => m.id === id);
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;
