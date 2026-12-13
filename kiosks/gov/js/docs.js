// 단색 선 아이콘 (이모지 대신)
export const ICON = {"gov": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 21h18M3 9h18\"/></svg>", "user": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-4 3.5-7 8-7s8 3 8 7\"/></svg>", "home": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6\"/></svg>", "car": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 16V11l2-5h10l2 5v5M3 16h18M5 16v3M19 16v3M7 13h2M15 13h2\"/></svg>", "card": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M3 10h18M7 15h3\"/></svg>", "doc": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M7 3h7l5 5v13H7z\"/><path d=\"M14 3v5h5M10 13h6M10 17h6\"/></svg>", "coin": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v10M9.5 9.5c.6-.9 1.6-1.2 2.5-1.2 1.4 0 2.5.7 2.5 1.8 0 2.4-5 1.3-5 3.8 0 1.1 1.1 1.9 2.5 1.9 1 0 2-.4 2.5-1.2\"/></svg>", "hand": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3c-3 0-5 2-5 5v3M12 3c3 0 5 2 5 5v6c0 4-2.5 7-5.5 7S6 18 6 15\"/><path d=\"M9 9c0-1.7 1.3-3 3-3s3 1.3 3 3v4M12 9v6M9 12v3\"/></svg>", "print": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z\"/></svg>", "warn": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3l10 18H2z\"/><path d=\"M12 10v5M12 18v.5\"/></svg>", "clock": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/></svg>", "check": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 12.5l4.5 4.5L19 7.5\"/></svg>"};

// 한빛시 무인민원발급기 — 발급 가능한 증명서 데이터
// 실제 무인민원발급기의 용어·수수료를 흉내 낸 시연용 데이터입니다. (실제 수수료와 다를 수 있습니다)
//
// opts: 이 증명서에서 고르는 발급 선택사항
//   rrn     — 주민등록번호 표기 (전체 표기 / 뒷자리 비공개)
//   past    — 과거의 주소 변동 사항 포함 여부
//   members — 세대원 포함 여부
//   purpose — 제출처·용도 입력
//   period  — 조회 기간

export const AGENCY = { name: "한빛시청", sub: "무인민원발급창구", en: "HANBIT CITY" };

export const CATEGORIES = [
  { id: "resident", name: "주민·가족", icon: ICON.user },
  { id: "estate", name: "부동산·토지", icon: ICON.home },
  { id: "car", name: "자동차", icon: ICON.car },
  { id: "tax", name: "세금·보험", icon: ICON.card },
  { id: "etc", name: "병적·기타", icon: ICON.doc },
];

const RESIDENT = { rrn: true, past: true, members: true, purpose: true };

export const DOCS = [
  // 주민·가족
  {
    id: "jumin-deungbon", cat: "resident", name: "주민등록표 등본", hanja: "住民登錄票 謄本",
    desc: "세대 전원의 주민등록 사항", fee: 400, opts: RESIDENT, popular: true,
  },
  {
    id: "jumin-chobon", cat: "resident", name: "주민등록표 초본", hanja: "住民登錄票 抄本",
    desc: "개인의 주민등록 사항", fee: 400, opts: { rrn: true, past: true, purpose: true }, popular: true,
  },
  {
    id: "gajok", cat: "resident", name: "가족관계증명서", hanja: "家族關係證明書",
    desc: "본인·부모·배우자·자녀", fee: 500, opts: { rrn: true, purpose: true }, popular: true,
  },
  { id: "honin", cat: "resident", name: "혼인관계증명서", hanja: "婚姻關係證明書", desc: "혼인·이혼 사항", fee: 500, opts: { rrn: true, purpose: true } },
  { id: "gibon", cat: "resident", name: "기본증명서", hanja: "基本證明書", desc: "출생·사망·개명 사항", fee: 500, opts: { rrn: true, purpose: true } },
  { id: "injang", cat: "resident", name: "인감증명서", hanja: "印鑑證明書", desc: "신고된 인감 대조", fee: 600, opts: { purpose: true }, selfOnly: true },
  { id: "bonin-seomyeong", cat: "resident", name: "본인서명사실확인서", desc: "인감 대신 쓰는 서명 확인", fee: 600, opts: { purpose: true }, selfOnly: true },

  // 부동산·토지
  { id: "tojidaejang", cat: "estate", name: "토지(임야)대장 등본", hanja: "土地臺帳 謄本", desc: "지번·지목·면적", fee: 500, opts: { purpose: true } },
  { id: "geonchukmul", cat: "estate", name: "건축물대장 등본", hanja: "建築物臺帳", desc: "건물 구조·용도·면적", fee: 500, opts: { purpose: true } },
  { id: "jiseokdo", cat: "estate", name: "지적도 등본", hanja: "地籍圖 謄本", desc: "토지 경계 도면", fee: 400, opts: { purpose: true } },
  { id: "gaebyeol-gongsi", cat: "estate", name: "개별주택가격 확인서", desc: "주택 공시가격", fee: 400, opts: { purpose: true } },

  // 자동차
  { id: "jadongcha-deungrok", cat: "car", name: "자동차등록원부(갑)", hanja: "自動車登錄原簿", desc: "차량 소유·저당 사항", fee: 300, opts: { purpose: true } },
  { id: "unjeon-gyeongryeok", cat: "car", name: "운전경력증명서", desc: "운전면허 취득·벌점 이력", fee: 400, opts: { purpose: true }, selfOnly: true },
  { id: "jadongcha-geomsa", cat: "car", name: "자동차 검사이력 조회", desc: "정기검사 기록", fee: 0, opts: { period: true } },

  // 세금·보험
  { id: "jibang-napse", cat: "tax", name: "지방세 납세증명서", hanja: "地方稅 納稅證明", desc: "지방세 체납 없음 확인", fee: 0, opts: { purpose: true }, selfOnly: true },
  { id: "jibang-sewon", cat: "tax", name: "지방세 세목별 과세증명서", desc: "연도별 과세 내역", fee: 400, opts: { purpose: true, period: true }, selfOnly: true },
  { id: "geongang-jagyeok", cat: "tax", name: "건강보험 자격득실확인서", desc: "직장·지역 가입 이력", fee: 0, opts: { purpose: true }, selfOnly: true },
  { id: "gukmin-yeongeum", cat: "tax", name: "국민연금 가입자 증명", desc: "가입 기간·납부액", fee: 0, opts: { purpose: true }, selfOnly: true },

  // 병적·기타
  { id: "byeongjeok", cat: "etc", name: "병적증명서", hanja: "兵籍證明書", desc: "군 복무 사항", fee: 0, opts: { purpose: true }, selfOnly: true },
  { id: "chulgugsa", cat: "etc", name: "출입국에 관한 사실증명", desc: "출국·입국 기록", fee: 0, opts: { purpose: true, period: true }, selfOnly: true },
  { id: "sodeuk-geumaek", cat: "etc", name: "소득금액증명", hanja: "所得金額證明", desc: "연간 소득 신고 내역", fee: 0, opts: { purpose: true, period: true }, selfOnly: true },
  { id: "sajin", cat: "etc", name: "토지이용계획확인서", desc: "용도지역·행위 제한", fee: 1000, opts: { purpose: true } },
];

// 발급 선택사항 보기
export const RRN_OPTIONS = [
  { id: "hide", name: "뒷자리 비공개", note: "******" },
  { id: "show", name: "전체 표기", note: "123456-1234567" },
];
export const PAST_OPTIONS = [
  { id: "no", name: "포함하지 않음" },
  { id: "yes", name: "포함" },
];
export const MEMBER_OPTIONS = [
  { id: "all", name: "세대원 전원 표기" },
  { id: "self", name: "본인만 표기" },
];
export const PERIODS = [
  { id: "1", name: "최근 1년" },
  { id: "3", name: "최근 3년" },
  { id: "5", name: "최근 5년" },
  { id: "all", name: "전체 기간" },
];
export const PURPOSES = [
  { id: "submit", name: "관공서 제출" },
  { id: "bank", name: "금융기관 제출" },
  { id: "company", name: "회사 제출" },
  { id: "self", name: "본인 확인용" },
];

export const MAX_COPIES = 5;

// 수수료 면제 대상 (화면에 작은 글씨로만 안내되는 부분)
export const EXEMPTIONS = [
  { id: "none", name: "해당 없음" },
  { id: "senior", name: "65세 이상" },
  { id: "basic", name: "기초생활수급자" },
  { id: "veteran", name: "국가유공자" },
];

export const PAY_METHODS = [
  { id: "card", name: "신용/체크카드", emoji: ICON.card },
  { id: "cash", name: "현금 (동전·지폐)", emoji: ICON.coin },
];

export const findDoc = (id) => DOCS.find((d) => d.id === id);
export const won = (n) => (n === 0 ? "무료" : `${n.toLocaleString("ko-KR")}원`);
