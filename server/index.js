import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { askLLM, OpenAI, MODEL } from "./llm.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
// `npm run mock` — API 키 없이 화면·음성 기능을 개발할 때 사용
const MOCK = process.argv.includes("--mock");

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(here, "..", "public")));

// API 없이도 흐름을 확인할 수 있도록, 화면의 첫 번째 주요 버튼을 안내하는 가짜 응답
function mockAnswer({ screenState, trigger }) {
  const target = screenState.buttons.find((b) => b.primary) ?? screenState.buttons[0];
  const prefix = trigger === "idle" ? "도와드릴까요? " : "";
  return target
    ? { speech: `${prefix}'${target.label}' 버튼을 눌러 주세요.`, highlight: [target.id] }
    : { speech: `${prefix}잠시만 기다려 주세요.`, highlight: [] };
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

    // 화면에 실제로 있는 버튼만 강조하도록 한 번 더 걸러 줍니다.
    const allowed = new Set(screenState.buttons.map((b) => b.id));
    reply.highlight = (reply.highlight ?? []).filter((id) => allowed.has(id));

    console.log(`[assist] ${Date.now() - started}ms | ${screenState.screen} | "${question || trigger}" → ${reply.speech} [${reply.highlight}]`);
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
    res.status(502).json({ speech: "죄송해요, 잠시 후 다시 말씀해 주세요.", highlight: [] });
  }
});

app.listen(PORT, () => {
  console.log(`든든버거 키오스크: http://localhost:${PORT}  (${MOCK ? "MOCK 모드" : `모델 ${MODEL}`})`);
  if (!MOCK && !process.env.OPENAI_API_KEY) {
    console.warn("⚠️  OPENAI_API_KEY 가 없습니다. .env 파일에 키를 넣거나, 키 없이 개발하려면 npm run mock 을 쓰세요.");
  }
});
