import { expect, test } from "@playwright/test";
import catalog from "../../content/docs/components/meta.json";

test("the guide lists every component and marks the active page", async ({
  page,
}) => {
  await page.goto("/docs/components/button");
  const mobile = (page.viewportSize()?.width ?? 0) < 768;
  const trigger = page.getByRole("button", { name: "Open navigation" });
  if (mobile) {
    await trigger.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Site navigation" });
    const close = drawer.getByRole("button", { name: "Close" });
    await expect(close).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(drawer.locator(":focus")).toHaveCount(1);
    await drawer.getByRole("link").last().focus();
    await page.keyboard.press("Tab");
    await expect(drawer.getByRole("link").first()).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(drawer.getByRole("link").last()).toBeFocused();
  }
  const nav = page.getByRole("navigation", { name: "Documentation" });
  const paths = await nav
    .locator("a")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  expect(paths.sort()).toEqual(
    [
      "/docs",
      ...catalog.pages.map((slug) =>
        slug === "index" ? "/docs/components" : `/docs/components/${slug}`
      ),
    ].sort()
  );
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("Button");
  if (mobile) {
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
});

const searchName = /^Search/;
test("search works with the keyboard and restores focus", async ({ page }) => {
  await page.goto("/docs/components/card");
  const button = page.getByRole("button", { name: searchName }).first();
  await button.focus();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search" });
  await dialog.getByRole("textbox").fill("Button");
  await expect(
    dialog.getByText("Button", { exact: true }).first()
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
});
