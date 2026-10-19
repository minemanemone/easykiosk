// 메뉴 데이터 — 화면(브라우저)과 서버(AI 프롬프트)가 함께 사용합니다.
// DOM을 쓰지 않는 순수 데이터 모듈로 유지해야 서버에서도 import 할 수 있습니다.

export const STORE_NAME = "든든버거";

export const CATEGORIES = [
  { id: "burger", name: "버거", emoji: "🍔" },
  { id: "side", name: "사이드", emoji: "🍟" },
  { id: "drink", name: "음료", emoji: "🥤" },
  { id: "dessert", name: "디저트", emoji: "🍦" },
];

// hasSet: 단품/세트 선택 가능, hasTemp: 따뜻하게/차갑게 선택, badge: 메뉴 카드에 붙는 표시
export const MENU = [
  { id: "bulgogi", category: "burger", name: "불고기버거", price: 4500, emoji: "🍔", desc: "달콤한 불고기 소스", hasSet: true, badge: "인기" },
  { id: "cheese", category: "burger", name: "치즈버거", price: 4800, emoji: "🧀", desc: "고소한 치즈 두 장", hasSet: true },
  { id: "chicken", category: "burger", name: "치킨버거", price: 5200, emoji: "🍗", desc: "바삭한 닭가슴살", hasSet: true },
  { id: "shrimp", category: "burger", name: "새우버거", price: 5000, emoji: "🦐", desc: "통새우 패티", hasSet: true, badge: "신메뉴" },
  { id: "fries", category: "side", name: "감자튀김", price: 2000, emoji: "🍟", desc: "갓 튀긴 감자", badge: "인기" },
  { id: "nugget", category: "side", name: "치킨너겟", price: 2500, emoji: "🍗", desc: "5조각" },
  { id: "cheesestick", category: "side", name: "치즈스틱", price: 2300, emoji: "🧀", desc: "2조각" },
  { id: "cola", category: "drink", name: "콜라", price: 1800, emoji: "🥤", desc: "시원한 탄산음료" },
  { id: "cider", category: "drink", name: "사이다", price: 1800, emoji: "🥤", desc: "시원한 탄산음료" },
  { id: "coffee", category: "drink", name: "아메리카노", price: 2000, emoji: "☕", desc: "따뜻하게 / 차갑게", hasTemp: true },
  { id: "icecream", category: "dessert", name: "아이스크림", price: 1000, emoji: "🍦", desc: "부드러운 바닐라" },
  { id: "pie", category: "dessert", name: "애플파이", price: 1800, emoji: "🥧", desc: "따끈한 사과 파이" },
];

// 세트 = 버거 + 감자튀김 + 음료
export const SET_EXTRA_PRICE = 2500;
export const SET_DRINKS = [
  { id: "cola", name: "콜라", emoji: "🥤" },
  { id: "cider", name: "사이다", emoji: "🫧" },
  { id: "zero", name: "제로콜라", emoji: "🥤" },
];

export const PAYMENT_METHODS = [
  { id: "card", name: "카드 결제", emoji: "💳", desc: "신용카드 · 체크카드" },
  { id: "cash", name: "현금 결제", emoji: "💵", desc: "지폐 · 동전" },
  { id: "mobile", name: "휴대폰 간편결제", emoji: "📱", desc: "카카오페이 · 삼성페이 등" },
];

export const findMenu = (id) => MENU.find((m) => m.id === id);
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;
