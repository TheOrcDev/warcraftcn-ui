import { expect, type Page, test } from "@playwright/test";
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

test("Button owns touch feedback and replay matches pointer hover", async ({
  page,
}) => {
  await page.goto("/preview/motion", { waitUntil: "networkidle" });
  const key = page.locator(".wc2-button").first();
  const paint = () =>
    key.evaluate((el) => {
      const css = getComputedStyle(el);
      return ["--rim", "--belly", "--jewel-x", "color"].map((k) =>
        css.getPropertyValue(k)
      );
    });
  await key.hover();
  const hover = await paint();
  await page.getByText("Replay hover").click();
  await expect(key).toHaveAttribute("data-feedback", "hover");
  expect(await paint()).toEqual(hover);
  // Desktop Firefox omits the TouchEvent constructor.
  const touch = (type: string) =>
    key.evaluate(
      (el, name) => el.dispatchEvent(new Event(name, { bubbles: true })),
      type
    );
  await touch("touchstart");
  await expect(key).toHaveAttribute("data-feedback", "press");
  await touch("touchcancel");
  await expect(key).toHaveAttribute("data-feedback", "hover");
});

for (const width of [116, 166, 0]) {
  test(`Button contrast at ${width || "settled crop boundaries"}`, async ({
    page,
    deviceScaleFactor: d = 1,
  }) => {
    test.setTimeout(120_000);
    await contrast(page, d, width);
  });
}

function samples(width: number) {
  const grid = document.createElement("section");
  grid.style.cssText =
    "position:absolute;inset:0 auto auto 0;width:1650px;display:flex;align-items:center;flex-wrap:wrap;gap:22px;padding:12px;background:#111618;z-index:9";
  const states = ["rest", "hover", "selected", "press", "disabled"];
  const widths = width ? [width] : [153, 154, 165, 219, 220, 231, 232, 440];
  const pairs = states.flatMap((from) =>
    (width ? states : [from]).map((to) => ({ from, to }))
  );
  for (const source of document.querySelectorAll(".wc2-card .wc2-button")) {
    for (const race of ["human", "orc", "night-elf", "undead"]) {
      for (const { from, to } of pairs) {
        for (const w of widths) {
          const el = source.cloneNode(true) as HTMLButtonElement;
          el.dataset.wc2Race = race;
          el.dataset.feedback = from;
          el.dataset.to = to;
          el.style.cssText = `width:${w}px;flex:none`;
          const label = el.querySelectorAll<HTMLElement>(".wc2-label")[0];
          label.style.visibility = "hidden";
          grid.append(el);
        }
      }
    }
  }
  document.body.append(grid);
  return grid.offsetHeight;
}

async function contrast(page: Page, d: number, width: number) {
  await page.goto("/preview/motion", { waitUntil: "networkidle" });
  // Render all directed pairs together. Hide only the ink so the screenshot
  // includes the actual browser's blend and crop directly beneath each label.
  const height = await page.evaluate(samples, width);
  await page.setViewportSize({ width: 1650, height: Math.max(height, 962) });
  await page.waitForLoadState("networkidle");
  const buttons = page.locator(".wc2-button[data-to]");
  await expect(buttons).toHaveCount(width ? 200 : 320);
  if (width) {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await buttons.evaluateAll((els) => {
      for (const el of els) {
        const target = el.getAttribute("data-to") ?? "rest";
        el.setAttribute("data-feedback", target);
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
  }
  const minima: Record<string, number> = {};
  for (let step = width ? 0 : 10; step <= 10; step++) {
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
        if (el.getAttribute("data-to") === "rest") {
          const rim = getComputedStyle(el.querySelectorAll(".wc2-glow")[0]);
          const belly = getComputedStyle(
            el.querySelectorAll(".wc2-face")[0],
            "::after"
          );
          if (
            Number.parseFloat(rim.transitionDuration) >
            Number.parseFloat(belly.transitionDuration)
          ) {
            throw new Error("Gold returns before the rim fades");
          }
        }
        const { x, y, width, height } = el
          .querySelectorAll(".wc2-face")[0]
          .getBoundingClientRect();
        const ink = getComputedStyle(
          el.querySelectorAll(".wc2-label")[0]
        ).color;
        const race = `${el.getAttribute("data-wc2-race")} ${el.getAttribute("data-recipe")}`;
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
  expect(Object.keys(minima)).toHaveLength(24);
  console.log(width, minima);
}
