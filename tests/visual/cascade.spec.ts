import { readFileSync } from "node:fs";
import { expect, type Locator, test } from "@playwright/test";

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
