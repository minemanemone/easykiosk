// 개발 서버: ① 시연용 키오스크 페이지 제공  ② 보조 도구(확장 프로그램)의 AI 요청 중계
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { askLLM, OpenAI, MODEL } from "./llm.js";
import { synthesizeStream, cached, warmUp, TTS_MODEL } from "./tts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
// `npm run mock` — API 키 없이 화면·음성 기능을 개발할 때 사용
const MOCK = process.argv.includes("--mock");

const app = express();
app.use(express.json({ limit: "200kb" }));
// http://localhost:3000/burger/ 처럼 kiosks/ 폴더의 키오스크들을 제공
app.use(express.static(path.join(here, "..", "kiosks")));
// 개발용: 캐릭터 미리보기(/dev/character.html)가 확장 프로그램의 그림 파일(/ext/...)을 불러옴
app.use("/dev", express.static(path.join(here, "..", "dev")));
app.use("/ext", express.static(path.join(here, "..", "extension")));
// 시연영상(/dev/demo.html)에 쓰는 판넬 사진
app.use("/photos", express.static(path.join(here, "..", "판넬사진")));

// API 없이도 흐름을 확인할 수 있도록 하는 가짜 응답
// (화면 바뀜: 창이 떴을 때만 말함 / 그 외: 화면의 첫 번째 버튼을 안내)
function mockAnswer({ screenState, trigger, question }) {
  const base = { should_speak: true, highlight: [], offer_click: null, goal_update: null, cart_update: null, alert: "none" };
  const target = screenState.buttons.find((b) => !b.disabled);
  if (trigger === "screen-change") {
    if (!screenState.popup || !target) return { ...base, should_speak: false, speech: "" };
    return { ...base, speech: `새 창이 떴어요. '${target.label}'을 확인해 주세요.`, highlight: [target.id], alert: "upsell" };
  }
  const stuck = trigger !== "voice";
  if (!target) return { ...base, speech: "잠시만 기다려 주세요." };
  return {
    ...base,
    speech: `${stuck ? "도와드릴까요? " : ""}'${target.label}' 버튼을 눌러 주세요.${stuck ? " 제가 대신 눌러 드릴까요?" : ""}`,
    highlight: [target.id],
    offer_click: stuck ? target.id : null,
    goal_update: trigger === "voice" && /주세요|할게요|먹을래/.test(question) ? question : null,
  };
}

app.post("/api/assist", async (req, res) => {
  const { question = "", trigger = "voice", screenState, history = [], goal = "", cart = "" } = req.body ?? {};
  if (!screenState || !Array.isArray(screenState.buttons)) {
    return res.status(400).json({ error: "screenState.buttons 가 필요합니다." });
  }

  const started = Date.now();
  try {
    const reply = MOCK
      ? mockAnswer({ screenState, trigger, question })
      : await askLLM({ question, trigger, screenState, history: history.slice(-4), goal, cart });

    // 화면에 실제로 있는 버튼만 가리키도록 한 번 더 걸러 줍니다.
    const allowed = new Set(screenState.buttons.map((b) => b.id));
    reply.highlight = (reply.highlight ?? []).filter((id) => allowed.has(id));
    if (!allowed.has(reply.offer_click) || trigger === "screen-change") reply.offer_click = null;
    if (!reply.should_speak) Object.assign(reply, { speech: "", highlight: [] });

    const said = reply.should_speak ? `${reply.speech} [${reply.highlight}]` : "(조용히 있음)";
    const extra = [
      reply.alert !== "none" && `알림: ${reply.alert}`,
      reply.goal_update !== null && `목표: "${reply.goal_update}"`,
      reply.offer_click && `대신 누르기 제안: ${reply.offer_click}`,
    ].filter(Boolean);
    console.log(
      `[assist] ${Date.now() - started}ms | ${screenState.title ?? ""} | "${question || trigger}" → ${said}${extra.length ? ` (${extra.join(", ")})` : ""}`,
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
    // 화면 바뀜(이지가 먼저 판단)에서 실패하면 조용히 넘어감
    res.status(502).json({
      should_speak: trigger !== "screen-change",
      speech: trigger === "screen-change" ? "" : "죄송해요, 잠시 후 다시 말씀해 주세요.",
      highlight: [], offer_click: null, goal_update: null, cart_update: null, alert: "none",
    });
  }
});

// 안내 문장 → AI 음성(mp3). 확장 프로그램의 <audio> 가 이 주소를 바로 틀어서, 만들어지는 대로 재생됩니다.
// mock 모드에서는 204 를 돌려줘서 브라우저 기본 목소리를 쓰게 합니다.
app.get("/api/tts", async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*"); // 다른 주소의 키오스크에서도 입 모양(소리 크기)을 잴 수 있게
  const text = String(req.query.text ?? "").trim();
  if (!text || text.length > 500) return res.status(400).end();
  if (MOCK) return res.status(204).end();

  const saved = cached(text);
  if (saved) return res.type("audio/mpeg").send(saved);

  const started = Date.now();
  try {
    let first = true;
    for await (const chunk of synthesizeStream(text)) {
      if (first) {
        res.type("audio/mpeg");
        console.log(`[tts] 첫 소리까지 ${Date.now() - started}ms | ${text}`);
        first = false;
      }
      res.write(chunk);
    }
    res.end();
  } catch (err) {
    console.error("[tts] 음성 생성 실패 — 브라우저 기본 목소리로 대신 읽습니다:", err.message);
    if (res.headersSent) res.end();
    else res.status(502).end();
  }
});

app.listen(PORT, () => {
  console.log(`이지키오스크 개발 서버: http://localhost:${PORT}  (${MOCK ? "MOCK 모드" : `모델 ${MODEL}, 음성 ${TTS_MODEL}`})`);
  console.log(`  · 키오스크 목록: http://localhost:${PORT}/`);
  console.log(`  · 캐릭터 미리보기: http://localhost:${PORT}/dev/character.html`);
  if (!MOCK && process.env.OPENAI_API_KEY) {
    warmUp().catch((err) => console.warn("[tts] 자주 쓰는 말 미리 만들기 실패:", err.message));
  }
  if (!MOCK && !process.env.OPENAI_API_KEY) {
    console.warn("⚠️  OPENAI_API_KEY 가 없습니다. .env 파일에 키를 넣거나, 키 없이 개발하려면 npm run mock 을 쓰세요.");
  }
});
