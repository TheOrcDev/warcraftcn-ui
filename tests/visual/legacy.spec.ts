import { readdirSync, readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { artURL } from "../../registry/art.mjs";

const themed = "avatar checkbox cursor skeleton tabs toast".split(" ");
const passive = "avatar card cursor label skeleton spinner".split(" ");
const slugs = readdirSync("components/ui/warcraftcn")
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => file.slice(0, -4));

test.beforeEach(async ({ page, baseURL }) => {
  await page.clock.setFixedTime(new Date("2026-01-01T12:00Z"));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (artURL.test(url.href)) {
      return route.fulfill({ path: `public${url.pathname}` });
    }
    if (url.origin === baseURL) {
      return route.continue();
    }
    return route.abort();
  });
});

async function ready(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(
        document.querySelectorAll<HTMLImageElement>(
          "main[data-ready] img, article .prose img"
        ),
        (image) => image.decode()
      )
    );
  });
}

async function cursor(page: Page, race: string) {
  // Browser screenshots omit OS pointers. Render the resolved CUR and protect hotspot bytes too.
  const src = await page.locator(".wc-cursor").evaluate((element) => {
    const url = getComputedStyle(element).cursor.split('"')[1];
    const image = new Image();
    image.src = url;
    element.append(image);
    return url;
  });
  expect(new URL(src).origin).toBe(new URL(page.url()).origin);
  const response = await page.request.get(src);
  expect(response.ok()).toBe(true);
  expect(await response.body()).toMatchSnapshot([
    "cursor",
    `cursor-${race}-pointer.cur`,
  ]);
}

async function expandedToast(
  page: Page,
  shot: (state: string) => Promise<void>
) {
  for (const button of (await page.getByRole("button").all()).slice(1)) {
    await button.press("Enter");
  }
  await expect(
    page.locator(
      "[data-sonner-toast] [style*='width: 264px'] > [style*='opacity: 1']"
    )
  ).toHaveCount(5);
  await page.mouse.move(0, 0);
  await page.locator("main :focus").blur();
  await shot("expanded");
}

async function preview(page: Page, slug: string, race: string) {
  const theme = await page.evaluate(() =>
    matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  );
  await page.goto(`/preview/${slug}?theme=${theme}&race=${race}`);
  await page.addStyleTag({
    content:
      "*, *::before, *::after { transition: none !important; animation: none !important; }",
  });
  await expect(page.locator("main[data-ready=true]")).toBeVisible();
  if (slug === "cursor" && race !== "default") {
    await cursor(page, race);
  }
  const shot = async (state: string) => {
    await ready(page);
    const name = [slug, `${slug}-${race}-${state}.png`];
    if (
      await page
        .locator("[data-radix-popper-content-wrapper], [data-sonner-toast]")
        .count()
    ) {
      await expect(page).toHaveScreenshot(name, { fullPage: true });
    } else {
      await expect(page.locator("main > div")).toHaveScreenshot(name);
    }
  };
  if (slug === "toast" && race !== "default") {
    await page.getByRole("button").first().press("Enter");
    await expandedToast(page, shot);
    return;
  }
  await shot("rest");
  if (passive.includes(slug)) {
    return;
  }
  await page.keyboard.press("Tab");
  const target = page.locator("main :focus");
  await expect(target).toBeVisible();
  await shot("focus");
  await target.blur();
  const first = page
    .locator("main :is(button,input,textarea,a[href]):not(:disabled)")
    .first();
  await first.hover();
  if (slug === "tooltip") {
    await expect(page.getByRole("tooltip")).toBeVisible();
  }
  if ("badge button radio-group tabs toast tooltip".split(" ").includes(slug)) {
    await shot("hover");
  }
  await page.mouse.down();
  if (["badge", "button", "pagination", "toast"].includes(slug)) {
    await shot("pressed");
  }
  await page.mouse.up();
  if (["accordion", "checkbox"].includes(slug)) {
    await shot("toggled");
  }
  if (slug === "button") {
    const frame = page.getByRole("button", { name: "Campaign" }).last();
    await page.mouse.move(0, 0);
    await page.keyboard.press("Tab");
    await expect(frame).toBeFocused();
    await shot("frame-focus");
    await frame.blur();
    await frame.hover();
    await shot("frame-hover");
    await page.mouse.down();
    await shot("frame-pressed");
    await page.mouse.up();
  }
  if (slug === "radio-group") {
    await page.keyboard.down("ArrowRight");
    await expect(page.getByRole("radio", { name: "B" }).first()).toBeFocused();
    await page.keyboard.up("ArrowRight");
    await expect(page.getByRole("radio", { name: "B" }).first()).toBeChecked();
    await shot("selected");
  }
  if (slug === "dropdown-menu") {
    await expect(page.getByRole("menu")).toBeVisible();
    await shot("open");
    await page.locator("[data-slot=dropdown-menu-sub-trigger]").hover();
    await expect(page.getByRole("menuitemradio").first()).toBeVisible();
    await shot("submenu");
  }
  if (slug === "tabs") {
    await page.getByRole("tab", { name: "Heroes" }).click();
    await shot("selected");
  }
  if (slug === "toast") {
    await expandedToast(page, shot);
  }
  if (slug === "tooltip") {
    for (const trigger of (await page.locator("main button").all()).slice(1)) {
      await page.mouse.move(0, 0);
      await trigger.hover();
      await expect(page.getByRole("tooltip")).toBeVisible();
      await shot(await trigger.innerText());
    }
  }
}

for (const slug of slugs) {
  for (const race of themed.includes(slug)
    ? ["default", "human", "orc", "elf", "undead"]
    : ["default"]) {
    test(`${slug} ${race}`, async ({ page }) =>
      await preview(page, slug, race));
  }
  test(`${slug} docs`, async ({ page }) => {
    await page.goto(`/docs/components/${slug}`);
    // Keep the original viewport position for the legacy pixel comparisons.
    // The standalone panel has its own interaction tests below.
    // Freeze both sticky navigation layers to avoid Chromium compositing changes during capture.
    // Avoid Chromium switching text antialiasing while promoting the open panel.
    await page.addStyleTag({
      content:
        "article > section:has(#example-content) {display: none !important;}" +
        "aside.sticky,body > header.sticky {position: static !important;}" +
        "[data-slot=accordion-content] {will-change: auto !important;}",
    });
    const example = page
      .locator("article .prose > :is(button,div,input,label,nav,textarea)")
      .first();
    await expect(example).toBeVisible();
    await ready(page);
    await expect(example).toHaveScreenshot([slug, `${slug}-docs.png`]);
  });
}

test("the isolated example and copied code share a fixture", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (value: string) => sessionStorage.setItem("copy", value),
      },
    });
  });
  await page.goto("/docs/components/button");
  const frame = page.frameLocator("#example-frame");
  const rally = frame.getByRole("button", { name: "Rally troops" });
  await rally.click();
  await expect(rally).toHaveAttribute("aria-pressed", "true");
  await rally.focus();
  await page.keyboard.press("Escape");
  const toggle = page.getByRole("button", { name: "Show code", exact: true });
  await expect(toggle).toBeFocused();
  await toggle.click();
  const panel = page.getByRole("region", { name: "Button example" });
  const demo = readFileSync(
    "components/ui/warcraftcn/example/button/demo.tsx",
    "utf8"
  );
  expect(await panel.locator("code").textContent()).toBe(demo);
  await panel.getByRole("button", { name: "Copy code" }).click();
  await expect(panel.getByRole("status")).toHaveText("Example copied.");
  expect(await page.evaluate(() => sessionStorage.getItem("copy"))).toBe(demo);
  await panel.getByRole("button", { name: "Show preview" }).click();
  await expect(rally).toHaveAttribute("aria-pressed", "true");
});

test("examples follow the host race and offer a narrow, still preview", async ({
  page,
}) => {
  await page.goto("/docs/components/card");
  await page
    .getByRole("combobox", { name: "Race", exact: true })
    .selectOption("undead");
  const panel = page.getByRole("region", { name: "Card example" });
  await panel.getByLabel("Reduce motion").check();
  await panel.getByRole("button", { name: "Narrow" }).click();
  const frame = page.frameLocator("#example-frame");
  await expect(frame.locator("html")).toHaveAttribute(
    "data-wc2-race",
    "undead"
  );
  await expect(frame.locator("html")).toHaveAttribute("data-still", "");
  await expect(frame.getByText("Supply ledger")).toBeVisible();
  expect(
    (await panel.locator("iframe").boundingBox())?.width
  ).toBeLessThanOrEqual(320);
});
