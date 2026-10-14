// 개발 서버: ① 시연용 키오스크 페이지 제공  ② 보조 도구(확장 프로그램)의 AI 요청 중계
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { askLLM, OpenAI, MODEL } from "./llm.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
// `npm run mock` — API 키 없이 화면·음성 기능을 개발할 때 사용
const MOCK = process.argv.includes("--mock");

const app = express();
app.use(express.json({ limit: "200kb" }));
// http://localhost:3000/burger/ 처럼 kiosks/ 폴더의 키오스크들을 제공
app.use(express.static(path.join(here, "..", "kiosks")));

// API 없이도 흐름을 확인할 수 있도록, 화면의 첫 번째 버튼을 안내하는 가짜 응답
function mockAnswer({ screenState, trigger }) {
  const target = screenState.buttons.find((b) => !b.disabled);
  const stuck = trigger !== "voice";
  if (!target) return { speech: "잠시만 기다려 주세요.", highlight: [], offer_click: null };
  return {
    speech: `${stuck ? "도와드릴까요? " : ""}'${target.label}' 버튼을 눌러 주세요.${stuck ? " 제가 대신 눌러 드릴까요?" : ""}`,
    highlight: [target.id],
    offer_click: stuck ? target.id : null,
  };
}

app.post("/api/assist", async (req, res) => {
  const { question = "", trigger = "voice", screenState, history = [] } = req.body ?? {};
  if (!screenState || !Array.isArray(screenState.buttons)) {
    return res.status(400).json({ error: "screenState.buttons 가 필요합니다." });
  }

  const started = Date.now();
  try {
    const reply = MOCK
      ? mockAnswer({ screenState, trigger })
      : await askLLM({ question, trigger, screenState, history: history.slice(-4) });

    // 화면에 실제로 있는 버튼만 가리키도록 한 번 더 걸러 줍니다.
    const allowed = new Set(screenState.buttons.map((b) => b.id));
    reply.highlight = (reply.highlight ?? []).filter((id) => allowed.has(id));
    if (!allowed.has(reply.offer_click)) reply.offer_click = null;

    console.log(
      `[assist] ${Date.now() - started}ms | ${screenState.title ?? ""} | "${question || trigger}" → ${reply.speech} [${reply.highlight}]${reply.offer_click ? ` (대신 누르기 제안: ${reply.offer_click})` : ""}`,
    );
    res.json(reply);
  } catch (err) {
    if (err instanceof OpenAI.AuthenticationError) {
      console.error("[assist] API 키 인증 실패 — .env 의 OPENAI_API_KEY 를 확인하세요.");
    } else if (err instanceof OpenAI.RateLimitError) {
      console.error("[assist] 요청 한도 초과 또는 크레딧 부족 — 잠시 후 다시 시도하거나 결제 상태를 확인하세요.");
    } else if (err instanceof OpenAI.APIError) {
      console.error(`[assist] API 오류 ${err.status}:`, err.message);
    } else {
      console.error("[assist] 처리 오류:", err);
    }
    res.status(502).json({ speech: "죄송해요, 잠시 후 다시 말씀해 주세요.", highlight: [], offer_click: null });
  }
});

app.listen(PORT, () => {
  console.log(`이지키오스크 개발 서버: http://localhost:${PORT}  (${MOCK ? "MOCK 모드" : `모델 ${MODEL}`})`);
  console.log(`  · 버거 키오스크: http://localhost:${PORT}/burger/`);
  if (!MOCK && !process.env.OPENAI_API_KEY) {
    console.warn("⚠️  OPENAI_API_KEY 가 없습니다. .env 파일에 키를 넣거나, 키 없이 개발하려면 npm run mock 을 쓰세요.");
  }
});
