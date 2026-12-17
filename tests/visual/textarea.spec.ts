import { expect, test } from "@playwright/test";
import sharp from "sharp";

async function corners(image: Buffer) {
  const { width, height } = await sharp(image).metadata();
  const crops: Buffer[] = [];
  for (const left of [0, width - 6]) {
    for (const top of [0, height - 6]) {
      crops.push(
        await sharp(image)
          .extract({ left, top, width: 6, height: 6 })
          .raw()
          .toBuffer()
      );
    }
  }
  return Buffer.concat(crops);
}

test("textarea preserves each Well during resize", async ({ page }) => {
  await page.goto("/preview/textarea");
  await page.locator("main[data-ready=true]").waitFor();
  const field = page.getByRole("textbox").first();
  const frame = page.locator(".wc2-frame").first();
  await expect(field).toHaveCSS("resize", "vertical");
  await expect(field).toHaveCSS("font-size", "16px");
  await expect(frame).toHaveCSS("transition-duration", "0s", {
    pseudo: "before",
  });
  await page.keyboard.press("Tab");
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS("outline-width", "2px");
  await expect(field).toHaveCSS("outline-offset", "2px");
  await field.blur();

  if (page.viewportSize()?.width !== 1440) {
    return;
  }
  const images = new Set<string>();
  for (const race of ["human", "orc", "night-elf", "undead"]) {
    const art = await frame.evaluate((el, kit) => {
      el.dataset.wc2Race = kit;
      return getComputedStyle(el, "::before").borderImageSource;
    }, race);
    images.add(art);
    // The face now extends beneath the translucent rim. Keep both dimensions
    // in phase with the 64px Grain repeat for a byte-exact corner comparison.
    let first: Buffer | undefined;
    for (const [width, height] of [
      [160, 96],
      [352, 224],
      [672, 480],
    ]) {
      const size = `resize:both;width:${width}px;height:${height}px`;
      await field.evaluate((el, css) => el.setAttribute("style", css), size);
      expect(await field.boundingBox()).toMatchObject({ width, height });
      await expect(frame).toHaveCSS("width", `${width}px`, {
        pseudo: "before",
      });
      const pixels = await corners(await field.screenshot());
      first ??= pixels;
      expect(pixels.equals(first)).toBe(true);
    }
  }
  expect(images.size).toBe(4);
  const box = await field.boundingBox();
  if (!box) {
    throw new Error("Missing textarea");
  }
  const x = box.x + box.width - 10;
  const y = box.y + box.height - 10;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 100, y - 100, { steps: 20 });
  await page.mouse.up();
  expect((await frame.boundingBox())?.height).toBeLessThan(box.height);
  const width = await field.evaluate((el) => getComputedStyle(el).width);
  await expect(frame).toHaveCSS("width", width, { pseudo: "before" });
});

test("textarea grows and shrinks with controlled orders", async ({ page }) => {
  await page.goto("/docs/components/textarea", { waitUntil: "networkidle" });
  const field = page.getByLabel("Orders", { exact: true });
  await expect(field).toHaveValue("Hold the eastern pass.");
  await page.evaluate(() => document.fonts.ready);
  await field.fill("March\n".repeat(12));
  await expect(page.getByText("72 / 500")).toBeVisible();
  const grown = await field.boundingBox();
  await field.fill("");
  await expect(page.getByText("0 / 500")).toBeVisible();
  expect((await field.boundingBox())?.height).toBeLessThan(grown?.height ?? 0);
});

test("textarea preserves intrinsic sizing and the recipe inset", async ({
  page,
}) => {
  await page.goto("/preview/textarea");
  await page.locator("main[data-ready=true]").waitFor();
  const field = page.getByRole("textbox").first();
  const widths = await field.evaluate((el: HTMLTextAreaElement) => {
    const host = document.createElement("div");
    document.body.append(host);
    const frame = el.closest(".wc2-frame");
    if (!frame) {
      throw new Error("Missing Well");
    }
    host.append(frame);
    el.cols = 28;
    el.style.setProperty("field-sizing", "fixed");
    return [
      "display:inline-block",
      "width:fit-content",
      "display:table-cell",
      "display:flex;width:fit-content",
    ].map((layout) => {
      host.style.cssText = layout;
      el.style.width = "";
      const intrinsic = el.offsetWidth;
      el.style.width = "320px";
      return [intrinsic, host.offsetWidth, el.offsetWidth];
    });
  });
  for (const [intrinsic, parent, explicit] of widths) {
    expect(intrinsic).toBeGreaterThan(180);
    expect([parent, explicit]).toEqual([320, 320]);
  }
  const control = page.locator("body > div > .wc2-frame > textarea").last();
  await control.evaluate((el) => {
    el.style.border = "0";
    el.parentElement?.style.setProperty("--wc2-pending", "none");
  });
  await expect(control).toHaveCSS("border-top-width", "6px");
});

test.describe("textarea without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("max-w-sm and invalid borders in forced colors", async ({ page }) => {
    await page.goto("/docs/components/textarea");
    const field = page.getByLabel("Report", { exact: true });
    const frame = field.locator("..");
    const width = await field.evaluate((el) => getComputedStyle(el).width);
    await expect(frame).toHaveCSS("width", width, { pseudo: "before" });
    await page.emulateMedia({ forcedColors: "active" });
    await expect(field).toHaveCSS("width", width);
    await expect(frame).toHaveCSS("border-width", "0px");
    await expect(field).toHaveCSS("border-width", "1px");
    await expect(field).toHaveCSS("border-style", "solid");
    await field.evaluate((el) => el.setAttribute("aria-invalid", "true"));
    await expect(field).toHaveCSS("border-style", "dashed");
    await expect(field).toHaveCSS("outline-style", "none");
    await field.focus();
    await expect(field).toHaveCSS("outline-width", "2px");
  });
});
