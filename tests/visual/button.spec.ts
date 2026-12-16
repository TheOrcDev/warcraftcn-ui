import { expect, test } from "@playwright/test";

test("button activation, composition and command states", async ({ page }) => {
  await page.goto("/docs/components/button");
  const demo = page.locator('[data-example="button"]');
  const submit = demo.getByRole("button", { exact: true, name: "Campaign" });
  await submit.press("Enter");
  await expect(demo.locator("output")).toContainText("1");
  await expect(submit).toHaveCSS("outline-width", "2px");
  await expect(submit).toHaveCSS("outline-offset", "2px");
  await page.keyboard.press("Tab");
  const link = demo.getByRole("link", { name: "Commands" });
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS("padding-left", "8px");
  const locked = page.getByRole("link", { name: "Locked orders" });
  await expect(locked).not.toHaveAttribute("type");
  await expect(locked).not.toHaveAttribute("href");
  await expect(locked).toHaveAttribute("role", "link");
  await expect(locked).toHaveAttribute("aria-disabled", "true");
  await link.press("Enter");
  await expect(page).toHaveURL("/docs/components/button#commands");
  await expect(demo.getByText("Build", { exact: true })).toBeDisabled();
  await expect(demo.getByRole("button", { name: "Scout" })).toHaveCount(0);
  const heal = demo.getByRole("button", { name: "Heal" });
  await heal.press("Space");
  await expect(heal).toHaveAttribute("aria-pressed", "true");
  await expect(heal).toHaveAttribute("data-recipe", "armed");
  await expect(heal).toContainText("Armed");
  await heal.press("Enter");
  await expect(heal).toHaveAttribute("data-recipe", "normal");
  await expect(demo.locator("output")).toContainText("1");
});

test("button inherits four distinct frames and the elf alias", async ({
  page,
}) => {
  await page.goto("/preview/button");
  const key = page.getByRole("button", { name: "Campaign" }).first();
  const host = page.locator("main");
  await key.press("Enter");
  await host.evaluate((el) => el.setAttribute("data-wc2-theme", "dark"));
  await expect(key).toHaveCSS("outline-color", "rgb(135, 222, 255)");
  await host.evaluate((el) => el.setAttribute("data-wc2-theme", "light"));
  await expect(key).toHaveCSS("outline-color", "rgb(0, 89, 131)");
  const frames = await key.evaluate((el) => {
    const host = el.closest("main");
    return ["human", "orc", "undead", "elf", "night-elf"].map((race) => {
      host?.setAttribute("data-wc2-race", race);
      return getComputedStyle(el, "::before").borderImageSource;
    });
  });
  expect(frames).not.toContain("none");
  expect(new Set(frames).size).toBe(4);
  expect(frames[3]).toBe(frames[4]);
});

test("Button demos leave room for adjacent Orc spikes", async ({ page }) => {
  for (const [path, name] of [
    ["/preview/rebuild/button?race=orc", "Campaign"],
    ["/docs/components/button", "Orc"],
    ["/docs/components/tooltip", "Left"],
  ] as const) {
    await page.goto(path);
    const button = page.getByRole("button", { exact: true, name });
    const gap = await button
      .locator("..")
      .evaluate((el) => Number.parseFloat(getComputedStyle(el).columnGap));
    expect(gap).toBeGreaterThanOrEqual(12);
  }
});
