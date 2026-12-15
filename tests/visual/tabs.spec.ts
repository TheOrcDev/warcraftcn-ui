import { expect, test } from "@playwright/test";

test("tabs scroll to focus and skip disabled", async ({ page }) => {
  await page.goto("/preview/tabs?race=elf");
  await expect(page.locator("main")).toHaveAttribute("data-ready", "true");
  await page.addStyleTag({ content: ".wc2-tabs { width: 185px }" });
  const tabs = page.getByRole("tab");
  await page.keyboard.press("Tab");
  await expect(tabs.first()).toBeFocused();
  await expect(tabs.first()).toHaveCSS("outline-width", "2px");
  await expect(tabs.first()).toHaveCSS("outline-offset", "2px");
  await expect(tabs.last()).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toBeInViewport({ ratio: 1 });
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toHaveText("Paladin");
  await page.keyboard.press("ArrowRight");
  await expect(tabs.first()).toBeFocused();
});
