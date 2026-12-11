// 한빛병원 진료과·의사 데이터 (화면에 보이는 글자만, AI 관련 코드 없음)
export const HOSPITAL = { name: "한빛병원", sub: "무인접수·수납" };

export const DEPTS = [
  { id: "im", name: "내과", hanja: "內科", desc: "소화기·호흡기·당뇨·고혈압", fee: 15600 },
  { id: "os", name: "정형외과", hanja: "整形外科", desc: "뼈·관절·허리·무릎 통증", fee: 17200 },
  { id: "ns", name: "신경외과", hanja: "神經外科", desc: "척추·디스크·뇌혈관", fee: 18400 },
  { id: "op", name: "안과", hanja: "眼科", desc: "백내장·녹내장·시력", fee: 16100 },
  { id: "ent", name: "이비인후과", hanja: "耳鼻咽喉科", desc: "귀·코·목·어지럼", fee: 15900 },
  { id: "ds", name: "피부과", hanja: "皮膚科", desc: "피부질환·알레르기", fee: 16800 },
];

// 의사별 남은 시간대 (am = 오전, pm = 오후)
export const DOCTORS = {
  im: [
    { id: "im1", name: "김정훈", title: "내과 과장", slots: [["am", "09:30"], ["am", "11:00"], ["pm", "14:00"], ["pm", "16:30"]] },
    { id: "im2", name: "박서연", title: "내과 전문의", slots: [["am", "10:00"], ["pm", "15:00"], ["pm", "17:00"]] },
  ],
  os: [
    { id: "os1", name: "이만수", title: "정형외과 과장", slots: [["am", "09:00"], ["am", "10:30"], ["pm", "14:30"]] },
    { id: "os2", name: "최유진", title: "정형외과 전문의", slots: [["pm", "13:30"], ["pm", "16:00"]] },
  ],
  ns: [{ id: "ns1", name: "한도윤", title: "신경외과 과장", slots: [["am", "09:30"], ["pm", "15:30"]] }],
  op: [{ id: "op1", name: "정미경", title: "안과 전문의", slots: [["am", "10:00"], ["am", "11:30"], ["pm", "14:00"]] }],
  ent: [{ id: "ent1", name: "오성민", title: "이비인후과 전문의", slots: [["am", "09:00"], ["pm", "16:00"]] }],
  ds: [{ id: "ds1", name: "윤하늘", title: "피부과 전문의", slots: [["am", "11:00"], ["pm", "17:30"]] }],
};

export const VISIT = [
  { id: "first", name: "초진", note: "이 병원에 처음 오셨거나 3년 이상 방문하지 않으신 경우" },
  { id: "again", name: "재진", note: "최근에 같은 진료과에서 진료를 받으신 경우" },
];

// 작은 글씨로만 안내되는 할인 — 도우미가 짚어 줄 거리
export const DISCOUNTS = [
  { id: "none", name: "해당 없음", rate: 0 },
  { id: "senior", name: "65세 이상 경로 감면", rate: 0.3 },
  { id: "veteran", name: "국가유공자 감면", rate: 0.5 },
];

export const findDept = (id) => DEPTS.find((d) => d.id === id);
export const findDoctor = (dept, id) => (DOCTORS[dept] ?? []).find((d) => d.id === id);
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;
