import { expect, test } from "@playwright/test";
import sharp from "sharp";

const linear = Array.from({ length: 256 }, (_, i) =>
  i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4
);
function luminance(p: Uint8Array | number[], i = 0) {
  return (
    0.2126 * linear[p[i]] +
    0.7152 * linear[p[i + 1]] +
    0.0722 * linear[p[i + 2]]
  );
}

test("Label contrast through every painted Button transition", async ({
  page,
  deviceScaleFactor: d = 1,
}) => {
  test.setTimeout(90_000);
  await page.goto("/preview/motion", { waitUntil: "networkidle" });
  // Render all directed pairs together. Hide only the ink so the screenshot
  // includes the actual browser's blend and crop directly beneath each label.
  await page.evaluate(() => {
    const grid = document.createElement("section");
    grid.style.cssText =
      "position:absolute;inset:0;display:grid;grid-template-columns:repeat(9,182px);grid-auto-rows:74px;place-items:center;background:#111618;z-index:9";
    const states = ["rest", "hover", "selected", "press", "disabled"];
    const source = document.querySelectorAll(".wc2-button")[0];
    for (const race of ["human", "orc", "night-elf", "undead"]) {
      for (const from of states) {
        for (const to of states) {
          const el = source.cloneNode(true) as HTMLButtonElement;
          el.dataset.wc2Race = race;
          el.dataset.feedback = from;
          el.dataset.to = to;
          el.style.width = "166px";
          el.querySelectorAll<HTMLElement>(".wc2-label")[0].style.visibility =
            "hidden";
          grid.append(el);
        }
      }
    }
    document.body.append(grid);
  });
  await page.waitForLoadState("networkidle");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const buttons = page.locator(".wc2-button[data-to]");
  await expect(buttons).toHaveCount(100);
  await buttons.evaluateAll((els) => {
    for (const el of els) {
      el.setAttribute("data-feedback", el.getAttribute("data-to") ?? "rest");
    }
    const animations = document.getAnimations();
    for (const kind of [CSSAnimation, CSSTransition]) {
      if (!animations.some((a) => a instanceof kind)) {
        throw new Error(`Missing ${kind.name}`);
      }
    }
    for (const a of animations) {
      a.pause();
    }
  });
  const minima: Record<string, number> = {};
  for (let step = 0; step <= 10; step++) {
    const cells = await buttons.evaluateAll((els, t) => {
      for (const a of document.getAnimations()) {
        if (!a.effect) {
          continue;
        }
        const { delay = 0, duration } = a.effect.getTiming();
        a.currentTime =
          a instanceof CSSTransition
            ? (delay + Number(duration)) * t
            : delay + Number(duration) * t;
      }
      return els.map((el) => {
        const { x, y, width, height } = el
          .querySelectorAll(".wc2-face")[0]
          .getBoundingClientRect();
        const ink = getComputedStyle(
          el.querySelectorAll(".wc2-label")[0]
        ).color;
        const race = el.getAttribute("data-wc2-race");
        return { x, y, width, height, ink, race };
      });
    }, step / 10);
    const { data, info } = await sharp(await page.screenshot())
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (const { x, y, width, height, ink, race } of cells) {
      const samples: number[] = [];
      const left = Math.round(d * (x + 0.2 * width)),
        right = Math.round(d * (x + 0.8 * width));
      const top = Math.round(d * (y + 0.25 * height)),
        bottom = Math.round(d * (y + 0.75 * height));
      for (let j = top; j < bottom; j++) {
        for (let i = left; i < right; i++) {
          samples.push(luminance(data, 3 * (j * info.width + i)));
        }
      }
      // The same central 60% x 50%, p95 luminance gate as metrics.text_metrics.
      samples.sort((a, b) => a - b);
      const ratio =
        (luminance((ink.match(/\d+/g) ?? []).map(Number)) + 0.05) /
        (samples[Math.floor(0.95 * samples.length)] + 0.05);
      const id = `${race} ${ink}`;
      minima[id] = Math.min(minima[id] ?? 99, ratio);
      expect(ratio, `${id} step ${step}`).toBeGreaterThanOrEqual(
        ink === "rgb(139, 146, 158)" ? 3 : 4.5
      );
    }
  }
  expect(Object.keys(minima)).toHaveLength(12);
  console.log(minima);
});
