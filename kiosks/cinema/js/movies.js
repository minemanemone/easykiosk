// 한빛시네마 상영 정보 (화면에 보이는 글자만, AI 관련 코드 없음)
export const CINEMA = { name: "한빛시네마", branch: "한빛점" };

export const MOVIES = [
  { id: "m1", title: "겨울 바다의 편지", grade: "12", run: 124, genre: "드라마", poster: "🌊", hot: true },
  { id: "m2", title: "아빠는 슈퍼히어로", grade: "ALL", run: 108, genre: "가족·코미디", poster: "🦸" },
  { id: "m3", title: "THE LAST SIGNAL", grade: "15", run: 141, genre: "SF·액션", poster: "🛰️" },
  { id: "m4", title: "국밥 한 그릇", grade: "ALL", run: 97, genre: "드라마", poster: "🍲" },
];

// 상영 형식 — 영어로만 적혀 있어 어르신이 구분하기 어렵습니다
export const SHOWS = {
  m1: [
    { id: "s1", time: "10:20", hall: "2관", fmt: "2D", left: 68 },
    { id: "s2", time: "13:05", hall: "2관", fmt: "2D", left: 24 },
    { id: "s3", time: "15:40", hall: "1관", fmt: "IMAX", left: 51, extra: 5000 },
    { id: "s4", time: "18:30", hall: "2관", fmt: "2D", left: 7 },
  ],
  m2: [
    { id: "s5", time: "09:50", hall: "4관", fmt: "2D", left: 80 },
    { id: "s6", time: "12:30", hall: "4관", fmt: "4DX", left: 18, extra: 8000 },
    { id: "s7", time: "16:10", hall: "4관", fmt: "2D", left: 62 },
  ],
  m3: [
    { id: "s8", time: "11:15", hall: "3관", fmt: "3D", left: 44, extra: 3000 },
    { id: "s9", time: "14:45", hall: "3관", fmt: "2D", left: 33 },
    { id: "s10", time: "20:00", hall: "1관", fmt: "IMAX", left: 12, extra: 5000 },
  ],
  m4: [
    { id: "s11", time: "10:40", hall: "5관", fmt: "2D", left: 71 },
    { id: "s12", time: "14:00", hall: "5관", fmt: "2D", left: 49 },
  ],
};

export const TICKETS = [
  { id: "adult", name: "성인", price: 14000, note: "" },
  { id: "teen", name: "청소년", price: 11000, note: "만 13~18세, 학생증 확인" },
  { id: "senior", name: "경로", price: 7000, note: "만 65세 이상, 신분증 확인" },
  { id: "disabled", name: "우대", price: 7000, note: "장애인·국가유공자, 증빙 확인" },
];

export const COMBO = { name: "팝콘 콤보 세트", sub: "팝콘(L) + 콜라(R) 2잔", was: 13500, now: 9900 };

export const ROWS = ["A", "B", "C", "D", "E", "F"];
export const COLS = 10;
// 이미 팔린 자리 (시연용 고정)
export const TAKEN = ["A3", "A4", "B5", "C1", "C2", "C7", "D4", "D5", "D6", "E9", "F2", "F8"];

export const findMovie = (id) => MOVIES.find((m) => m.id === id);
export const findShow = (mid, sid) => (SHOWS[mid] ?? []).find((s) => s.id === sid);
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;
