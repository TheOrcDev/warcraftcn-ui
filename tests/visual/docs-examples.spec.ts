import { expect, test } from "@playwright/test";

test("the inventory trigger controls the disclosed text", async ({ page }) => {
  await page.goto("/docs/components/tooltip");
  const frame = page.frameLocator("#example-frame");
  const button = frame.getByRole("button", { name: "Inventory" });
  const paragraph = frame.getByText("Pack, rope and torch");
  await expect(paragraph).toBeAttached();
  const id = await paragraph.getAttribute("id");
  expect(id).toBeTruthy();
  await expect(button).toHaveAttribute("aria-controls", id ?? "");
  await expect(paragraph).toBeHidden();
  await button.press("Enter");
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(paragraph).toBeVisible();
  await button.press("Space");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(paragraph).toBeHidden();
});

test("one dispatch creates one notification in the example", async ({
  page,
}) => {
  await page.goto("/docs/components/toast");
  const frame = page.frameLocator("#example-frame");
  await frame.getByRole("button", { name: "Send orders" }).click();
  await expect(frame.locator('section[aria-live="polite"]')).toHaveCount(1);
  await expect(frame.locator("[data-sonner-toast]")).toHaveText([
    "Orders sent",
  ]);
});
