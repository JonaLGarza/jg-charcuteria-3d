/**
 * Renders the pictures taken from the 3D scene: public/poster.webp, shown until the scene starts, and
 * public/board.webp, the full board at the end of the page.
 * Run it with `yarn dev` open, after changing the models or the opening shot: node scripts/poster.mjs
 */
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const H = 960;
const W = 2400;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto("http://localhost:5173/jg-charcuteria-3d/?poster");
// Keep moving until it starts: the dev server may reload the page once while it prepares three.js.
for (let i = 0; i < 40 && !(await page.$('.scene[data-state="ready"]')); i++) {
  await page.mouse.move(5 + i, 5);
  await page.waitForTimeout(500);
}
await page.addStyleTag({ content: "html,body{background:none!important} header,main,footer,.poster{display:none!important}" });
await page.waitForTimeout(6000);
// 1.5 x 1 screen heights around the point the camera looks at: 69% across, 52% down.
const png = await page.screenshot({ omitBackground: true, clip: { x: W * 0.69 - H * 0.75, y: H * 0.02, width: H * 1.5, height: H * 0.98 } });
const webp = await page.evaluate(async (data) => {
  const image = new Image();
  image.src = data;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1260;
  canvas.height = 840;
  // The last 2% falls below the screen and is empty.
  canvas.getContext("2d").drawImage(image, 0, 0, 1260, 840 * 0.98);
  return canvas.toDataURL("image/webp", 0.8).split(",")[1];
}, `data:image/png;base64,${png.toString("base64")}`);
writeFileSync(new URL("../public/poster.webp", import.meta.url), Buffer.from(webp, "base64"));

// A small window draws faster, so the food has time to land and settle.
await page.setViewportSize({ width: 400, height: 300 });
const board = await page.evaluate(async () => {
  // The dev server hands back the same module the page is running.
  const { motion, useStore } = await import("/jg-charcuteria-3d/src/store.ts");
  const { INGREDIENTS } = await import("/jg-charcuteria-3d/src/lib/ingredients.ts");
  useStore.getState().load({ size: "l", picks: INGREDIENTS.map((i) => i.id) });
  await new Promise((next) => setTimeout(next, 8000));
  // Trim the empty space above and below the board.
  const trimmed = Object.assign(document.createElement("canvas"), { width: 1240, height: 560 });
  trimmed.getContext("2d").drawImage(motion.scene.photo(1400, 840), -62, -170);
  return trimmed.toDataURL("image/webp", 0.8).split(",")[1];
});
writeFileSync(new URL("../public/board.webp", import.meta.url), Buffer.from(board, "base64"));
await browser.close();
