// OpenAI API 호출부 — 화면 정보 + 질문을 보내고 { speech, highlight, offer_click } JSON을 받습니다.

import OpenAI from "openai";
import { SYSTEM_PROMPT, RESPONSE_SCHEMA } from "./prompt.js";

export const MODEL = process.env.OPENAI_MODEL || "gpt-5.4-mini";
// 키오스크 안내는 짧은 응답이 중요하므로 추론 강도를 낮게 둡니다.
// 추론(reasoning)을 지원하지 않는 모델(gpt-4.1 등)을 쓸 때는 .env 에서 OPENAI_REASONING_EFFORT= 처럼 비워 두세요.
const REASONING_EFFORT = process.env.OPENAI_REASONING_EFFORT ?? "low";

// OPENAI_API_KEY 환경 변수를 자동으로 읽습니다. 키가 없으면 생성 시 오류가 나므로
// mock 모드에서도 서버가 뜰 수 있게 첫 요청 때 만듭니다.
let client;
export const getClient = () => (client ??= new OpenAI());

const SORRY = { speech: "죄송해요, 잠시 후 다시 말씀해 주세요.", highlight: [], offer_click: null };

// 확장 프로그램이 감지한 "막힘" 종류 → AI에게 전달할 설명
const STUCK_TRIGGERS = {
  idle: "막힘(무응답) — 손님이 한동안 화면을 누르지 않았습니다.",
  misstap: "막힘(헛터치) — 손님이 버튼이 아닌 곳을 여러 번 눌렀습니다.",
  repeat: "막힘(같은 동작 반복) — 손님이 이전·취소 같은 버튼을 반복해서 눌렀습니다.",
};

function buildUserContent({ question, trigger, screenState, history }) {
  const parts = [`[현재 화면]\n${JSON.stringify(screenState)}`];
  if (history.length > 0) {
    const lines = history.map((t) => `손님: ${t.user}\n안내원: ${t.assistant}`).join("\n");
    parts.push(`[최근 대화]\n${lines}`);
  }
  if (STUCK_TRIGGERS[trigger]) {
    parts.push(`[상황] ${STUCK_TRIGGERS[trigger]}`);
  } else {
    parts.push(`[손님 질문]\n${question}`);
  }
  return parts.join("\n\n");
}

export async function askLLM({ question = "", trigger = "voice", screenState, history = [] }) {
  // 매 요청을 한 번의 입력으로 보냅니다. 최근 대화는 본문에 텍스트로 넣어 단순하게 유지합니다.
  const response = await getClient().responses.create({
    model: MODEL,
    instructions: SYSTEM_PROMPT,
    input: buildUserContent({ question, trigger, screenState, history }),
    max_output_tokens: 2000,
    ...(REASONING_EFFORT && { reasoning: { effort: REASONING_EFFORT } }),
    text: {
      format: { type: "json_schema", name: "kiosk_guide", schema: RESPONSE_SCHEMA, strict: true },
    },
  });

  if (response.status === "incomplete") {
    console.warn("[llm] 응답이 중간에 끊겼습니다:", response.incomplete_details?.reason);
    return SORRY;
  }
  // 모델이 답변을 거부한 경우 output_text 대신 refusal 이 담겨 옵니다.
  const refusal = response.output
    .flatMap((item) => (item.type === "message" ? item.content : []))
    .find((c) => c.type === "refusal");
  if (refusal) {
    console.warn("[llm] refusal:", refusal.refusal);
    return SORRY;
  }

  if (!response.output_text) return SORRY;
  return JSON.parse(response.output_text);
}

export { OpenAI };
