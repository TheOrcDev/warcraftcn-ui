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

test("settings show keyboard focus on both surfaces in every race", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const controls = page.locator(".campaign-settings :is(select,input)");
  await expect(controls).toHaveCount(3);
  for (const race of ["human", "night-elf", "undead", "orc"]) {
    await page
      .getByRole("combobox", { name: "Race", exact: true })
      .selectOption(race);
    for (const tile of ["stone", "paper"]) {
      await page.getByLabel("Card surface").selectOption(tile);
      await page.getByRole("link", { name: "Browse components" }).focus();
      const color = tile === "stone" ? "rgb(135, 222, 255)" : "rgb(0, 89, 131)";
      for (const field of await controls.all()) {
        await page.keyboard.press("Tab");
        await expect(field).toBeFocused();
        await expect(field).toHaveCSS("outline-style", "solid");
        await expect(field).toHaveCSS("outline-width", "2px");
        await expect(field).toHaveCSS("outline-color", color);
      }
    }
  }
});

test("Human shows the saved theme after reload even when it matches the OS", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const header = page.getByRole("combobox", { name: "Theme", exact: true });
  const settings = page.getByRole("combobox", {
    name: "Site theme",
  });
  const os = await page.evaluate(() =>
    matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  );
  await settings.selectOption(os);
  await expect(header).toHaveValue(os);
  await page.reload({ waitUntil: "networkidle" });
  await expect(header).toHaveValue(os);
  await expect(settings).toHaveValue(os);
  await page.emulateMedia({ colorScheme: os === "dark" ? "light" : "dark" });
  await expect(page.locator("html")).toContainClass(os);
  await header.selectOption("system");
  await expect(settings).toHaveValue("system");
  await expect(page.locator("html")).toContainClass(
    os === "dark" ? "light" : "dark"
  );
});
