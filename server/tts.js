// AI 음성(TTS) — 안내 문장을 부드러운 목소리 mp3로 만듭니다.
// 다 만들어질 때까지 기다리지 않고, 만들어지는 대로 흘려보내서(스트리밍) 소리가 빨리 시작되게 합니다.
// 실패하면 확장 프로그램이 브라우저 기본 목소리로 대신 읽습니다.

import { getClient } from "./llm.js";

export const TTS_MODEL = process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts";
const TTS_VOICE = process.env.OPENAI_TTS_VOICE || "coral";

// 말투 지시문 (gpt-4o-mini-tts 만 지원) — 목소리 느낌은 여기서 다듬으세요.
const INSTRUCTIONS = `따뜻하고 상냥한 안내원의 목소리로 말하세요.
키오스크가 낯선 어르신께 말하듯 천천히, 또박또박, 부드럽게 말합니다.
재촉하는 느낌 없이 차분하게, 문장 끝은 다정하게 내려 주세요.`;

// 자주 쓰는 말은 서버가 켜질 때 미리 만들어 둡니다. (assistant.js 의 문장과 같아야 함)
export const COMMON_PHRASES = [
  "네, 말씀하세요.",
  "네, 잠시만요.",
  "잠깐만요, 찾아볼게요.",
  "알겠어요. 파란 테두리 버튼을 직접 눌러 주세요.",
  "눌러 드렸어요. 바뀐 화면을 확인해 주세요.",
];

// 같은 문장은 다시 만들지 않고 저장해 둔 소리를 씁니다.
const MAX_CACHE = 200;
const cache = new Map();
export const cached = (text) => cache.get(text);
function remember(text, audio) {
  cache.set(text, audio);
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value); // 가장 오래된 것부터 지움
}

/** mp3 조각을 만들어지는 대로 하나씩 내보냄. 다 만들면 저장해 둠 */
export async function* synthesizeStream(text) {
  const response = await getClient().audio.speech.create({
    model: TTS_MODEL,
    voice: TTS_VOICE,
    input: text,
    response_format: "mp3",
    speed: 0.95,
    ...(TTS_MODEL.startsWith("gpt-") && { instructions: INSTRUCTIONS }),
  });
  const chunks = [];
  for await (const chunk of response.body) {
    chunks.push(chunk);
    yield chunk;
  }
  remember(text, Buffer.concat(chunks));
}

export async function warmUp() {
  for (const text of COMMON_PHRASES) {
    if (cached(text)) continue;
    for await (const _ of synthesizeStream(text));
  }
}
