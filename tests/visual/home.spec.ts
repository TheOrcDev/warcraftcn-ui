import { expect, test } from "@playwright/test";
import catalog from "../../content/docs/components/meta.json";

test("campaign settings and the complete component catalog", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const links = page
    .getByRole("navigation", { name: "Component categories" })
    .getByRole("link");
  expect(
    await links.evaluateAll((items) =>
      items.map((item) => item.getAttribute("href")).sort()
    )
  ).toEqual(
    catalog.pages
      .filter((slug) => slug !== "index")
      .map((slug) => `/docs/components/${slug}`)
      .sort()
  );
  await page.getByLabel("Card surface").selectOption("paper");
  await expect(page.locator("main .wc2-card")).toHaveAttribute(
    "data-tile",
    "paper"
  );
  await page.getByLabel("Reduce demo motion").check();
  await expect(page.locator(".campaign-intro")).toHaveAttribute(
    "data-still",
    "true"
  );
  await page
    .getByRole("combobox", { name: "Site theme" })
    .selectOption("light");
  await expect(page.locator("html")).toContainClass("light");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
});

test("install copies both registry URLs with a selectable fallback", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) => {
          if (sessionStorage.getItem("copied")) {
            throw new DOMException("Clipboard denied", "NotAllowedError");
          }
          sessionStorage.setItem("copied", text);
        },
      },
    });
  });
  await page.goto("/", { waitUntil: "networkidle" });
  const copy = page.getByRole("button", { name: "Copy install" });
  const command = page.locator("main code");
  await copy.click();
  await expect(page.locator("main [role=status]")).toContainText("Copied");
  expect(await page.evaluate(() => sessionStorage.getItem("copied"))).toBe(
    await command.innerText()
  );
  for (const part of ["button", "card"]) {
    await expect(command).toContainText(
      `https://www.warcraftcn.com/r/${part}.json`
    );
  }
  await copy.click();
  await expect(page.locator("main [role=status]")).toContainText("manually");
  await expect(command).toHaveCSS("user-select", "all");
});

test("settings use ink on parchment and Orc gets two original Keys", async ({
  page,
}) => {
  await page.goto("/");
  for (const race of ["human", "night-elf", "undead", "orc"]) {
    await page.evaluate((id) => {
      document.documentElement.dataset.wc2Race = id;
    }, race);
    const settings = page.locator(".campaign-settings select");
    for (const select of await settings.all()) {
      await expect(select).toHaveCSS("appearance", "none");
      await expect(select).toHaveCSS("color", "rgb(40, 28, 18)");
      await expect(select).toHaveCSS("background-color", "rgb(246, 234, 209)");
    }
    const actions = page.locator(".campaign-actions .wc2-button:visible");
    await expect(actions).toHaveCount(2);
    await expect(actions.last()).toHaveAttribute(
      "data-recipe",
      race === "orc" ? "key" : "crest"
    );
  }
  const link = page.getByRole("link", { name: "OrcDev", exact: true });
  expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});
