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
  const wide = await buttons.last().boundingBox();
  expect(wide?.width).toBeGreaterThan(195);
  for (const button of [buttons.first(), buttons.last()]) {
    await expect(button).toHaveCSS("height", "44px");
    const face = button.locator(".wc2-face");
    await expect(face).toHaveCSS("background-size", "cover");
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
