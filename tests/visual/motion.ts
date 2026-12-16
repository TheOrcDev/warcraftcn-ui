import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";
import { hang } from "../../scripts/assets/gate.json";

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
    browserName,
  }) => {
    test.setTimeout(browserName === "firefox" && d === 2 ? 240_000 : 120_000);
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

const fillPath = /^\/art\/v2\/([^/]+\/(stone|paper)-fill)@/;

function cardFrames(els: Element[], t: number) {
  for (const a of document.getAnimations()) {
    if (a.effect) {
      const { delay = 0, duration } = a.effect.getTiming();
      a.currentTime = delay + Number(duration) * t;
    }
  }
  return els.map((el) => {
    const card = el.getBoundingClientRect();
    const text = el.querySelectorAll("p")[0];
    const orn = el.querySelectorAll(":scope > .wc2-orn")[0];
    const shade = getComputedStyle(
      el.querySelectorAll(".wc2-face")[0],
      "::before"
    );
    const sprays = ["::before", "::after"].map((pseudo) => {
      const css = getComputedStyle(orn, pseudo);
      const m = new DOMMatrixReadOnly(
        css.transform === "none" ? undefined : css.transform
      );
      const caps = orn.getBoundingClientRect();
      return {
        top: caps.top - card.top + Number.parseFloat(css.top),
        bleed:
          pseudo === "::before"
            ? card.left - caps.left - Number.parseFloat(css.marginLeft)
            : caps.right - card.right - Number.parseFloat(css.marginRight),
        angle: (Math.atan2(m.b, m.a) * 180) / Math.PI,
        origin: css.transformOrigin,
        opacity: css.opacity,
        delay: Number.parseFloat(css.animationDelay),
      };
    });
    return {
      race: el.getAttribute("data-wc2-race"),
      tile: el.getAttribute("data-material"),
      box: card.toJSON(),
      rect: text.getBoundingClientRect().toJSON(),
      ink: getComputedStyle(text).color,
      trim: getComputedStyle(orn).opacity,
      shade: Number(shade.opacity),
      sprays,
    };
  });
}

function checkSprite(
  { race, trim, shade, sprays }: ReturnType<typeof cardFrames>[number],
  step: number
) {
  const elf = race === "night-elf";
  const pivots = elf ? ["24px 10px", "16px 10px"] : ["", "30px 3px"];
  const peak = elf ? [2, -2] : [0, race === "undead" ? 1.5 : 0];
  expect(trim).toBe("1");
  expect(shade).toBeGreaterThanOrEqual(0.9);
  if (step === 5 || race !== "human") {
    expect(shade).toBeCloseTo(race === "human" ? 0.9 : 1);
  }
  for (const [i, spray] of sprays.entries()) {
    expect(spray.opacity).toBe("1");
    expect(Math.abs(spray.angle)).toBeLessThanOrEqual(
      Math.abs(peak[i]) + 0.001
    );
    expect(spray.bleed).toBeCloseTo(hang[race as keyof typeof hang]);
    expect(spray.top).toBeCloseTo(48);
    // Even a full 40px lever at this angle stays inside the Surface bleed.
    expect(
      spray.bleed + (40 * Math.abs(spray.angle) * Math.PI) / 180
    ).toBeLessThanOrEqual(12);
    if (step === 5) {
      expect(spray.angle).toBeCloseTo(peak[i]);
      if (peak[i]) {
        expect(spray.origin).toBe(pivots[i]);
      }
      expect(spray.delay).toBeCloseTo(elf && i ? 0.06 : 0);
    }
  }
}

test("Card sprites stay attached and text stays legible on Stone and Paper", async ({
  page,
  deviceScaleFactor: d = 1,
}) => {
  test.setTimeout(90_000);
  const fills = new Set<string>();
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    const match = path.match(fillPath);
    if (match && response.ok()) {
      fills.add(match[1]);
    }
  });
  await page.goto("/preview/motion", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    const grid = document.createElement("section");
    grid.style.cssText =
      "position:absolute;inset:0;display:grid;grid-template-columns:repeat(4,400px);grid-auto-rows:300px;place-items:center;background:#111618;z-index:9";
    const source = document.querySelectorAll(".wc2-card")[0];
    for (const tile of ["stone", "paper"]) {
      for (const race of ["human", "orc", "night-elf", "undead"]) {
        const card = source.cloneNode(true) as HTMLElement;
        card.dataset.wc2Race = race;
        card.dataset.material = tile;
        card.dataset.tile = tile;
        card.style.width = "360px";
        const key = card.querySelectorAll("button")[0];
        const text = card.querySelectorAll("p")[0];
        text.style.visibility = "hidden";
        card.replaceChildren(
          ...card.querySelectorAll(
            ":scope > [aria-hidden=true]:not(.wc2-divider)"
          ),
          key,
          text
        );
        grid.append(card);
      }
    }
    document.body.append(grid);
  });
  const cards = page.locator(".wc2-card[data-wc2-race]");
  await expect.poll(() => fills.size).toBe(8);
  await page.waitForLoadState("networkidle");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const still = await cards.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().toJSON())
  );
  await cards.locator("button").evaluateAll((els) => {
    for (const el of els) {
      el.setAttribute("data-feedback", "hover");
    }
    for (const a of document.getAnimations()) {
      a.pause();
    }
  });
  const minima: Record<string, number> = {};
  for (let step = 0; step <= 10; step++) {
    const cells = await cards.evaluateAll(cardFrames, step / 10);
    const { data, info } = await sharp(await page.screenshot())
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(cells.map((c) => c.box)).toEqual(still);
    for (const cell of cells) {
      checkSprite(cell, step);
      const { race, tile, rect, ink } = cell;
      const samples: number[] = [];
      for (let y = Math.ceil(d * rect.top); y < d * rect.bottom; y++) {
        for (let x = Math.ceil(d * rect.left); x < d * rect.right; x++) {
          samples.push(luminance(data, 3 * (y * info.width + x)));
        }
      }
      samples.sort((a, b) => a - b);
      const bg =
        samples[Math.floor(samples.length * (tile === "paper" ? 0.05 : 0.95))];
      const fg = luminance((ink.match(/\d+/g) ?? []).map(Number));
      const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      const id = `${race} ${tile}`;
      minima[id] = Math.min(minima[id] ?? 99, ratio);
      expect(ratio, id).toBeGreaterThanOrEqual(4.5);
    }
  }
  expect(Object.keys(minima)).toHaveLength(8);
  console.log(minima);
});

test("Card responds to enabled actions only and respects motion preferences", async ({
  page,
}) => {
  await page.goto("/preview/motion", { waitUntil: "networkidle" });
  await page.getByText("Night Elf", { exact: true }).click();
  const key = page.locator(".wc2-button").first();
  const ornaments = page.locator(".wc2-card > .wc2-orn");
  const cue = () =>
    ornaments.evaluate((el) => getComputedStyle(el, "::before").animationName);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(key).toBeFocused();
  expect(await cue()).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await cue()).toBe("wc2-sway");
  await key.blur();
  expect(await cue()).toBe("none");
  await key.hover();
  expect(await cue()).toBe("wc2-sway");
  await key.evaluate((el) => {
    el.closest(".wc2-card")?.append(el);
    el.setAttribute("data-feedback", "press");
    el.setAttribute("disabled", "");
  });
  expect(await cue()).toBe("none");
  await expect(ornaments).toHaveCSS("opacity", "1");
  await page.locator(".wc2-card > button").evaluate((el) => {
    el.removeAttribute("disabled");
  });
  expect(await cue()).toBe("wc2-sway");
  await page.emulateMedia({ forcedColors: "active" });
  if (
    await page.evaluate(() => matchMedia("(forced-colors: active)").matches)
  ) {
    expect(await cue()).toBe("none");
  }
});

test("Only the nearest Card reacts to a nested action", async ({ page }) => {
  await page.goto("/preview/motion", { waitUntil: "networkidle" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const cards = page.locator(".wc2-card");
  await cards.evaluate((inner) => {
    // Preserve the actual action wrappers at every level.
    const outer = inner.cloneNode(true) as HTMLElement;
    const middle = inner.cloneNode(true) as HTMLElement;
    inner.before(outer);
    outer.append(middle);
    middle.append(inner);
  });
  const cues = () =>
    cards.evaluateAll((els) =>
      els.map(
        (el) =>
          getComputedStyle(
            el.querySelectorAll(":scope > .wc2-face")[0],
            "::before"
          ).animationName
      )
    );
  const key = cards.last().locator("button").first();
  const innerOnly = ["none", "none", "wc2-lift"];
  await key.hover();
  expect(await cues()).toEqual(innerOnly);
  await page.mouse.move(0, 0);
  expect(await cues()).toEqual(["none", "none", "none"]);
  for (const state of ["press", "hover"]) {
    await key.evaluate(
      (el, feedback) => el.setAttribute("data-feedback", feedback),
      state
    );
    expect(await cues()).toEqual(innerOnly);
  }
  await key.evaluate((el) => el.removeAttribute("data-feedback"));
  await page.keyboard.press("Tab");
  await key.focus();
  expect(await cues()).toEqual(innerOnly);
  await cards.first().locator("button").first().hover();
  expect(await cues()).toEqual(["wc2-lift", "none", "wc2-lift"]);
});

test("Card press starts once and reduced motion cancels every painted cue", async ({
  page,
}) => {
  await page.goto("/preview/motion", { waitUntil: "networkidle" });
  const card = page.locator(".wc2-card");
  for (const [race, names] of [
    ["human", ["wc2-lift"]],
    ["orc", []],
    ["night-elf", ["wc2-sway", "wc2-sway"]],
    ["undead", ["wc2-sway"]],
  ] as const) {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const result = await card.evaluate((el, id) => {
      el.setAttribute("data-wc2-race", id);
      const key = el.querySelectorAll("button")[0];
      const animations = () =>
        document
          .getAnimations()
          .filter(
            (a): a is CSSAnimation =>
              a instanceof CSSAnimation &&
              ["wc2-lift", "wc2-sway"].includes(a.animationName)
          );
      key.dataset.feedback = "press";
      const press = animations().map((a) => a.animationName);
      key.removeAttribute("data-feedback");
      const rest = animations().length;
      key.dataset.feedback = "hover";
      const hover = animations();
      for (const a of hover) {
        a.pause();
      }
      key.dataset.feedback = "press";
      const held = animations();
      return {
        press,
        rest,
        count: hover.length,
        same:
          held.length === hover.length && held.every((a) => hover.includes(a)),
      };
    }, race);
    expect(result, race).toEqual({
      press: names,
      rest: 0,
      count: names.length,
      same: true,
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const cues = await card.evaluate((el) => {
      const face = el.querySelectorAll(".wc2-face")[0];
      const orn = el.querySelectorAll(".wc2-orn")[0];
      const shade = getComputedStyle(face, "::before");
      const sprites = ["::before", "::after"].map((pseudo) =>
        getComputedStyle(orn, pseudo)
      );
      return [
        shade.animationName,
        shade.opacity,
        ...sprites.flatMap((s) => [s.animationName, s.transform]),
      ];
    });
    expect(cues, race).toEqual(["none", "1", "none", "none", "none", "none"]);
    await card
      .locator("button")
      .first()
      .evaluate((el) => el.removeAttribute("data-feedback"));
  }
});

test("Only the Undead face keeps its native crop up to 220px", async ({
  page,
}) => {
  await page.goto("/preview/motion", { waitUntil: "networkidle" });
  const button = page.locator(".wc2-card .wc2-button").first();
  const settings = await button.evaluate((el) => {
    const face = el.querySelectorAll(".wc2-face")[0];
    el.setAttribute("aria-pressed", "true");
    return ["undead", "orc"].map((race) => {
      el.setAttribute("data-wc2-race", race);
      const crops = [153, 154, 219, 220].map((width) => {
        (el as HTMLElement).style.width = `${width + 12}px`;
        return getComputedStyle(face, "::before").content === '""';
      });
      return { crops, light: getComputedStyle(face, "::after").opacity };
    });
  });
  expect(settings).toEqual([
    { crops: [true, true, true, false], light: "0.24" },
    { crops: [true, false, false, false], light: "0.28" },
  ]);
});
