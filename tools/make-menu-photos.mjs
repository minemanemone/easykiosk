// 키오스크 메뉴 사진 만들기 — OpenAI 이미지 모델로 음식 사진(투명 배경)을 생성해 kiosks/*/img/ 에 저장
//
// 사용법 (프로젝트 폴더에서):
//   node --env-file=.env tools/make-menu-photos.mjs                 # 아직 없는 사진만 전부 생성
//   node --env-file=.env tools/make-menu-photos.mjs --only bulgogi  # 한 장만 (시험용)
//   node --env-file=.env tools/make-menu-photos.mjs --force         # 이미 있어도 다시 생성
// 옵션: --model gpt-image-1-mini  --quality low|medium|high

import OpenAI from "openai";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MENU as BURGER_MENU, SET_DRINKS } from "../kiosks/burger/js/menu.js";
import { MENU as CAFE_MENU } from "../kiosks/cafe/js/menu.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const ONLY = arg("only");
const FORCE = process.argv.includes("--force");
const MODEL = arg("model", "gpt-image-1-mini");
const QUALITY = arg("quality", "medium");

// 버거 메뉴에는 영어 이름이 없어서 사진 설명을 따로 적어 둠
const BURGER_EN = {
  bulgogi: "a Korean bulgogi burger with sweet soy-glazed beef patty, lettuce and mayo in a sesame bun",
  cheese: "a double cheeseburger with two melted cheddar slices",
  chicken: "a crispy fried chicken breast burger with lettuce and mayo",
  shrimp: "a Korean shrimp burger with a crispy golden whole-shrimp patty",
  fries: "golden french fries in a red paper carton",
  nugget: "five golden chicken nuggets",
  cheesestick: "two fried mozzarella cheese sticks",
  cola: "a cold cola in a branded-free paper cup with a lid and straw",
  cider: "a clear lemon-lime soda in a paper cup with ice and a straw",
  coffee: "a cup of black americano coffee in a white paper cup",
  icecream: "a vanilla soft-serve ice cream cone",
  pie: "a golden fried apple pie turnover",
  zero: "a cold zero-sugar cola in a black paper cup with a lid and straw",
};

// 기본 설명이 맞지 않는 메뉴는 따로 적음 (따뜻한 음료, 에스프레소, 탄산음료 등)
const OVERRIDE = {
  "burger/cola": "dark brown fizzy cola with visible bubbles and ice cubes in a clear glass, no straw",
  "burger/cider": "clear colorless sparkling lemon-lime soda with bubbles, ice cubes and a lime slice in a clear glass",
  "burger/zero": "dark cola with bubbles and ice in a clear glass, with a black and silver zero-sugar style coaster, no text",
  "cafe/espresso": "a single shot of espresso with golden crema in a small white ceramic demitasse cup on a saucer",
  "cafe/cappuccino": "a hot cappuccino with thick milk foam and latte art in a white ceramic cup on a saucer",
  "cafe/yuja": "hot Korean citron tea (yuja-cha) with citron peel strips in a clear glass mug, steam rising",
  "cafe/chamomile": "hot chamomile tea, pale golden color, in a clear glass teacup with a few chamomile flowers beside it",
};

const jobs = [
  // photo 가 있는 메뉴는 다른 메뉴의 사진을 그대로 쓰므로 새로 만들지 않습니다
  ...BURGER_MENU.filter((m) => !m.photo).map((m) => ({ kiosk: "burger", id: m.id, name: m.name, desc: BURGER_EN[m.id] })),
  ...SET_DRINKS.filter((d) => !BURGER_MENU.some((m) => m.id === d.id)).map((d) => ({ kiosk: "burger", id: d.id, name: d.name, desc: BURGER_EN[d.id] })),
  ...CAFE_MENU.map((m) => ({ kiosk: "cafe", id: m.id, name: m.name, desc: `${m.en}${m.dessert ? "" : m.opts.temp === "ice" ? ", iced, in a clear plastic cup" : ", iced, in a clear plastic cup with ice"}` })),
]
  .map((j) => ({ ...j, desc: OVERRIDE[`${j.kiosk}/${j.id}`] ?? j.desc }))
  // --only 는 쉼표로 여러 개 가능: --only cola,cider
  .filter((j) => !ONLY || ONLY.split(",").includes(j.id));

const prompt = (j) =>
  `Professional commercial food photography of ${j.desc} (${j.name}). ` +
  `Single item, centered, three-quarter view, appetizing, bright soft studio lighting, realistic, ` +
  `no text, no logos, no plate, no table, isolated on a transparent background. Fast food kiosk menu photo style.`;

const client = new OpenAI();
const PARALLEL = 4; // 동시에 만드는 장 수
let made = 0;
async function makeOne(j) {
  const dir = path.join(root, "kiosks", j.kiosk, "img");
  const file = path.join(dir, `${j.id}.webp`);
  if (!FORCE && fs.existsSync(file)) return;
  fs.mkdirSync(dir, { recursive: true });
  const started = Date.now();
  try {
    const res = await client.images.generate({
      model: MODEL,
      prompt: prompt(j),
      size: "1024x1024",
      quality: QUALITY,
      background: "transparent",
      output_format: "webp",
      output_compression: 70, // 용량 줄이기 (1장 1MB 넘던 것 → 수백 KB)
    });
    fs.writeFileSync(file, Buffer.from(res.data[0].b64_json, "base64"));
    made++;
    const u = res.usage;
    console.log(`✅ ${j.kiosk}/${j.id} (${j.name}) ${Date.now() - started}ms${u ? ` · 토큰 입력 ${u.input_tokens} / 출력 ${u.output_tokens}` : ""}`);
  } catch (err) {
    console.error(`❌ ${j.kiosk}/${j.id} (${j.name}): ${err.message}`);
  }
}
const queue = [...jobs];
await Promise.all(Array.from({ length: PARALLEL }, async () => {
  while (queue.length) await makeOne(queue.shift());
}));
console.log(`\n완료: ${made}장 생성 (대상 ${jobs.length}개, 이미 있던 사진은 건너뜀)`);
