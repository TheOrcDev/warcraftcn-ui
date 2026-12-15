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
    await frame.evaluate((el, kit) => {
      el.dataset.wc2Race = kit;
    }, race);
    images.add(
      await frame.evaluate(
        (el) => getComputedStyle(el, "::before").borderImageSource
      )
    );
    let first: Buffer | undefined;
    for (const [width, height] of [
      [160, 96],
      [320, 192],
      [640, 480],
    ]) {
      await field.evaluate(
        (el, size) => {
          el.style.cssText = `resize:both;width:${size.width}px;height:${size.height}px`;
        },
        { width, height }
      );
      expect(await frame.boundingBox()).toMatchObject({ width, height });
      const pixels = await corners(await frame.screenshot());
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
  expect(await frame.boundingBox()).toEqual(await field.boundingBox());
});

test("textarea grows and shrinks with controlled orders", async ({ page }) => {
  await page.goto("/docs/components/textarea");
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
