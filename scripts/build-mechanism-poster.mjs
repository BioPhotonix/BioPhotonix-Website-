/**
 * The stills of the mechanism graphic on the technology page, and where its
 * labels stand in them.
 *
 *   npm run build && npm start &
 *   node scripts/build-mechanism-poster.mjs
 *
 * RetinaExplainer3D shows a still of its 3D scene until the moving version is
 * ready to take over from exactly that frame, and shows only the still where
 * the moving version cannot run. The still has to be the scene's own picture,
 * so it is taken from the running site: the page is opened with the scene
 * told to draw its first frame and stop, the labels and the old still are
 * hidden, and the box is photographed, once as a phone lays it out (taller
 * than wide) and once as everything wider does.
 *
 * Writes public/images/mechanism/poster-tall.webp and poster-wide.webp, and
 * src/content/mechanism.json: each still's size and where the scene put the
 * three labels that follow the eye. Run it again after any change to
 * retina-scene.ts or to the framing in RetinaExplainer3D, then rebuild.
 *
 * Needs Playwright, like the test suite (see scripts/test/browser/launch.mjs).
 */
import fs from "node:fs";
import sharp from "sharp";
import { launch } from "./test/browser/launch.mjs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const OUT = "public/images/mechanism";
const JSON_PATH = "src/content/mechanism.json";
const BOX = '[role="img"][aria-label^="A 3D eye"]';

/* Twice the size of the box on a large phone and on a laptop; the browser
   scales it for anything else until the moving picture takes over. */
const SHOTS = {
  tall: { width: 440, height: 900 },
  wide: { width: 1440, height: 1000 },
};

const data = JSON.parse(fs.readFileSync(JSON_PATH, "utf8"));
fs.mkdirSync(OUT, { recursive: true });
const browser = await launch();

for (const [framing, viewport] of Object.entries(SHOTS)) {
  const ctx = await browser.newContext({ baseURL: BASE, viewport, deviceScaleFactor: 2 });
  await ctx.route("**/_vercel/insights/**", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
  await ctx.addInitScript(() => {
    window.__MECHANISM_STILL__ = true;
    // A headless browser draws in software; the scene would decline that.
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, attrs) {
      return get.call(this, type, attrs && { ...attrs, failIfMajorPerformanceCaveat: false });
    };
  });
  const page = await ctx.newPage();
  await page.goto("/technology", { waitUntil: "networkidle" });
  const box = page.locator(BOX);
  await box.scrollIntoViewIfNeeded();
  await page.waitForSelector(`${BOX}[data-live="true"]`, { timeout: 30_000 });
  await page.addStyleTag({ content: "[data-mechanism-labels], [data-mechanism-poster] { visibility: hidden !important }" });
  // The canvas fades in over half a second, and the section's own reveal takes longer.
  await page.waitForTimeout(2000);

  const anchors = await box.evaluate((el) => {
    const at = (sel) => {
      const s = el.querySelector(sel).style;
      return [parseFloat(s.left) / 100, parseFloat(s.top) / 100].map((n) => Math.round(n * 1e4) / 1e4);
    };
    return { retina: at('[data-anchor="retina"]'), pupil: at('[data-anchor="pupil"]'), macula: at('[data-anchor="macula"]') };
  });
  const shot = await box.screenshot();
  const file = `${OUT}/poster-${framing}.webp`;
  const info = await sharp(shot).webp({ quality: 84, effort: 6 }).toFile(file);
  data[framing] = { size: [info.width, info.height], ...anchors };
  console.log(`${file}: ${info.width} x ${info.height}, ${(info.size / 1024).toFixed(0)} KB; labels ${JSON.stringify(anchors)}`);
  await ctx.close();
}
await browser.close();

fs.writeFileSync(
  JSON_PATH,
  `{\n  "t0": ${data.t0},\n` + ["tall", "wide"].map((f) => `  "${f}": ${JSON.stringify(data[f]).replace(/,"/g, ', "').replace(/^\{/, "{ ").replace(/\}$/, " }")}`).join(",\n") + "\n}\n",
);
console.log(`${JSON_PATH} written. Rebuild the site so the page carries the new positions.`);
