import { expect, test } from "@playwright/test";

test("tabs skip disabled entries and expose the focused frame", async ({
  page,
}) => {
  await page.goto("/preview/tabs?race=elf");
  await expect(page.locator("main")).toHaveAttribute("data-ready", "true");
  const tabs = page.getByRole("tab");
  await page.keyboard.press("Tab");
  await expect(tabs.first()).toBeFocused();
  await expect(tabs.first()).toHaveCSS("outline-width", "2px");
  await expect(tabs.first()).toHaveCSS("outline-offset", "2px");
  await expect(tabs.last()).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toHaveText("Paladin");
  await page.keyboard.press("ArrowRight");
  await expect(tabs.first()).toBeFocused();
});
