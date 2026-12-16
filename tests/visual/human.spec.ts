import { expect, test } from "@playwright/test";

test("Human pilot art and proportions", async ({ page }) => {
  const images: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "image") {
      images.push(r.url());
    }
  });
  await page.goto("/preview/human");
  await page.evaluate(() => document.fonts.ready);
  const buttons = page.locator(".wc2-button");
  await expect(buttons.first()).toHaveCSS("width", "116px");
  if ((page.viewportSize()?.width ?? 0) > 900) {
    const label = buttons.last().locator(".wc2-label");
    await label.evaluate((el) => {
      el.textContent = "Requisition lumber for the northern keep";
    });
  }
  const wide = await buttons.last().boundingBox();
  expect(wide?.width).toBeGreaterThan(195);
  for (const button of [buttons.first(), buttons.last()]) {
    await expect(button).toHaveCSS("height", "44px");
    const face = button.locator(".wc2-face");
    // The exported face is 110 × 32 with 44 px ends at native scale.
    await expect(face).toHaveCSS("height", "32px");
    await expect(face).toHaveCSS("border-image-width", "8px 44px");
    await expect(face).toHaveCSS("border-image-repeat", "repeat stretch");
    const frame = await button.evaluate((el) => {
      const css = getComputedStyle(el, "::before");
      return [css.borderImageWidth, css.borderImageRepeat];
    });
    expect(frame).toEqual(["18px", "round stretch"]);
    const rim = button.locator(".wc2-glow");
    await expect(rim).toHaveCSS("border-image-repeat", "round stretch");
  }
  for (const tile of ["stone", "paper"]) {
    const face = page.locator(`[data-material="${tile}"] > .wc2-face`);
    await expect(face).toHaveCSS("border-image-source", "none");
    const fill = new RegExp(`${tile}-fill`);
    await expect(face).toHaveCSS("background-image", fill);
  }
  expect(images.length).toBeGreaterThan(16);
  const art = new URL("/art/v2/human/", page.url());
  expect(images.every((url) => url.startsWith(art.href))).toBe(true);
});

test("Orc v2 requests keep legacy paint", async ({ page }) => {
  await page.goto("/preview/human?race=orc");
  const orcs = page.locator(
    ".wc2[data-wc2-race=orc], [data-wc2-race=orc] > .wc2"
  );
  await expect(orcs).toHaveCount(4);
  await expect(page.locator(".wc2[data-wc2-race][data-art]")).toHaveCount(0);
  const paint = await orcs.evaluateAll((els) =>
    els.map((e) => [
      getComputedStyle(e, "::before").borderImageSource,
      getComputedStyle(e.querySelector(".wc2-face") ?? e).backgroundImage,
    ])
  );
  expect(paint.slice(2)).toEqual(paint.slice(0, 2));
  expect(paint.flat().every((image) => image.includes("data:image/webp"))).toBe(
    true
  );
});

test("Night Elf tier one uses its own paint and the shared shade", async ({
  page,
}) => {
  const images: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "image") {
      images.push(new URL(r.url()).pathname);
    }
  });
  await page.goto("/preview/night-elf");
  await page.evaluate(() => document.fonts.ready);
  const buttons = page.locator(".wc2-button");
  await expect(buttons).toHaveCount(12);
  await expect(buttons.first()).toHaveCSS("width", "166px");
  for (const index of [0, 1]) {
    const button = buttons.nth(index);
    const frame = await button.evaluate((el) => {
      const css = getComputedStyle(el, "::before");
      return [css.borderImageWidth, css.borderImageOutset];
    });
    expect(frame).toEqual(["22px", "4px"]);
    await expect(button.locator(".wc2-glow")).toHaveCSS(
      "border-image-width",
      "18px 38px"
    );
    await expect(button.locator(".wc2-face")).toHaveCSS(
      "border-image-repeat",
      "stretch repeat"
    );
  }
  for (const tile of ["stone", "paper"]) {
    const card = page.locator(`[data-material="${tile}"]`);
    // Chromium versions serialize a common size once or once per layer.
    for (const [layer, size, count] of [
      [".wc2-orn", "57px 57px", 4],
      [".wc2-rails", "20px 188px", 2],
    ] as const) {
      const actual = await card
        .locator(layer)
        .evaluate((el) => getComputedStyle(el).backgroundSize);
      expect([size, new Array(count).fill(size).join(", ")]).toContain(actual);
    }
  }
  expect(
    images.some((path) => path.startsWith("/art/v2/orc/keep-shade@"))
  ).toBe(true);
  for (const part of [
    "key-frame",
    "key-face-disabled",
    "key-face-pressed",
    "keep-run-v-left",
    "paper-fill",
    "stone-fill",
  ]) {
    expect(
      images.some((path) => path.startsWith(`/art/v2/night-elf/${part}@`))
    ).toBe(true);
  }
  expect(
    images.every(
      (path) =>
        path.startsWith("/art/v2/night-elf/") ||
        path.startsWith("/art/v2/orc/keep-shade@")
    )
  ).toBe(true);
});

test("Night Elf focus clears the leaves on Key and Crest", async ({ page }) => {
  await page.goto("/preview/human");
  const states = page.locator('section[aria-label="Button states"]');
  await states.evaluate((el) => {
    el.setAttribute("data-wc2-race", "night-elf");
    el.removeAttribute("inert");
  });
  for (const recipe of ["key", "crest"]) {
    await page.keyboard.press("Tab");
    for (const state of [":focus-visible", '[data-feedback="focus"]']) {
      const host = states.locator(`[data-recipe="${recipe}"]${state}`);
      const ring = recipe === "crest" ? host.locator(".wc2-orn") : host;
      await expect(ring).toHaveCSS("outline-style", "solid");
      await expect(ring).toHaveCSS("outline-offset", "6px");
    }
  }
});
