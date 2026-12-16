import { readFileSync } from "node:fs";
import { expect, type Locator, test } from "@playwright/test";
import tailwind from "@tailwindcss/postcss";
import postcss from "postcss";

// Replay the real layer blocks as separate chunks after the route has loaded
// its fonts, assets and Tailwind utilities. Avoid reloading their dependencies.
function layers(file: string) {
  const css = readFileSync(
    `components/ui/warcraftcn/styles/${file}.css`,
    "utf8"
  );
  const start = css.indexOf("@layer ");
  if (start < 0) {
    throw new Error(`Missing component layer in ${file}`);
  }
  return css.slice(start);
}

const shared = ["recipes", "art/key", "art/keep"].map(layers).join("\n");
const components = [
  layers("card"),
  layers("button"),
  // The local Card and Button specificity guards would mask a layer regression.
  // A single class must beat both recipe geometry and generated art variables.
  "@layer components { .cascade-probe { min-block-size: 44px; --wc2-x: 9px; color: gold; } }",
].join("\n");

test("component-first chunks preserve Tailwind layer order", async ({
  page,
}) => {
  // Start with a blank document. A site stylesheet would predeclare the order.
  for (const [from, source] of [
    [
      "component.css",
      '@import "./components/ui/warcraftcn/styles/button.css";',
    ],
    [
      "consumer.css",
      '@import "tailwindcss" source(none); @source inline("shadow");',
    ],
  ]) {
    const { css } = await postcss([tailwind({ optimize: true })]).process(
      source,
      { from }
    );
    await page.addStyleTag({ content: css });
  }

  // Exercise adjacent layers even when Chromium skips Tailwind's fallback.
  const order = ["properties", "theme", "base", "components", "utilities"];
  for (const [index, lower] of order.slice(0, -1).entries()) {
    const higher = order[index + 1];
    const prop = `--against-${lower}`;
    await page.addStyleTag({
      content: `
        @layer ${higher} { :root { ${prop}: ${higher}; } }
        @layer ${lower} { :root { ${prop}: ${lower}; } }
      `,
    });
    await expect(page.locator("html")).toHaveCSS(prop, higher);
  }
});

for (const path of [
  "/preview/card",
  "/rebuild",
  "/preview/button",
  "/preview/rebuild/button",
]) {
  for (const sharedLast of [true, false]) {
    const order = sharedLast ? "recipes last" : "components last";
    test(`cascade on ${path} with ${order}`, async ({ page }) => {
      await page.goto(path);
      await page.locator('main[data-ready="true"]').waitFor();
      const sheets = sharedLast ? [components, shared] : [shared, components];
      for (const content of sheets) {
        await page.addStyleTag({ content });
      }

      await page.evaluate(() => {
        const sample = document.createElement("button");
        sample.className = "wc2 wc2-frame cascade-probe";
        sample.dataset.recipe = "key";
        sample.dataset.rule = "action";
        document.body.append(sample);
      });
      const probe = page.locator(".cascade-probe");
      await expect(probe).toHaveCSS("min-block-size", "44px");
      await expect(probe).toHaveCSS("padding-left", "9px");

      await probe.evaluate((el) => el.setAttribute("aria-pressed", "true"));
      await expect(probe).toHaveCSS("color", "rgb(255, 255, 255)");

      const frames: Locator[] = [];
      if (path === "/preview/card" || path === "/rebuild") {
        const card = page.locator(".wc2-card").first();
        await expect(card).toHaveCSS("border-width", "12px");
        const inset = await card.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const face = el.querySelector(".wc2-face")?.getBoundingClientRect();
          return face && [face.x - box.x, face.y - box.y];
        });
        expect(inset).toEqual([6, 6]);
        frames.push(card);
      }
      if (path !== "/preview/card") {
        const button = page.locator('.wc2-button[data-recipe="key"]').first();
        await expect(button).toHaveCSS("min-block-size", "44px");
        await expect(button).toHaveCSS("height", "44px");
        frames.push(button);
      }
      if (path === "/preview/rebuild/button") {
        const heal = page.getByRole("button", { name: "Heal" });
        // Let the browser serialize the expected tint in its own color space.
        const resting = await probe.evaluate((el) => {
          el.style.color = "color-mix(in srgb, white 80%, var(--wc2-accent))";
          return getComputedStyle(el).color;
        });
        await expect(heal).toHaveAttribute("aria-pressed", "false");
        await expect(heal).toHaveCSS("color", resting);
        await heal.press("Space");
        await expect(heal).toHaveAttribute("aria-pressed", "true");
        await expect(heal).toHaveAttribute("data-recipe", "armed");
        await expect(heal).toHaveCSS("color", "rgb(255, 255, 255)");
      }

      for (const frame of frames) {
        await frame.evaluate((el) => el.classList.add("px-2"));
        await expect(frame).toHaveCSS("padding-left", "8px");
        await expect(frame).toHaveCSS("padding-right", "8px");
      }
      await page.emulateMedia({ forcedColors: "active" });
      for (const frame of frames) {
        await expect(frame).toHaveCSS("border-width", "1px");
        await expect(frame).toHaveCSS("display", "none", {
          pseudo: "before",
        });
        await expect(frame.locator(":scope > .wc2-face")).toHaveCSS(
          "display",
          "none"
        );
      }
    });
  }
}
