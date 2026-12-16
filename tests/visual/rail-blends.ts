import type { Page, TestInfo } from "@playwright/test";

// Keep the real Card container and its subpixel layout. Pack only the rail
// strips in the screenshot so the dense sweep fits in a single viewport.
export async function railBlends(page: Page, info: TestInfo, race: string) {
  const ranges: Record<string, number[][]> = {
    human: [[0, 110, 165]],
    "night-elf": [
      [0, 158, 230],
      [0, 287.5, 302],
      [2, 159, 224],
      [2, 296.5, 315],
    ],
    undead: [
      [0, 86, 319],
      [2, 159, 217],
    ],
  };
  if (!ranges[race]) {
    return [];
  }
  // Two strips per size. The first 2,600px hold 12 columns of 84
  // horizontal rails. The last 600px hold 18 vertical rails per row.
  const counts = [0, 0];
  const layout: {
    x: number;
    y: number;
    side: number;
    size: number;
    v: boolean;
  }[] = [];
  for (const [axis, min, end] of ranges[race]) {
    const v = axis === 2;
    for (let size = min; size < end; size += 0.5) {
      for (const side of [axis, axis + 1]) {
        const i = counts[axis / 2]++;
        const x = v ? 2600 + 32 * (i % 18) : 210 * Math.floor(i / 84);
        const y = v ? 128 * Math.floor(i / 18) : 32 * (i % 84);
        layout.push({ x, y, side, size, v });
      }
    }
  }
  const rows = await page.evaluate((slots) => {
    const grid = document.querySelector("#joins");
    const original = grid?.firstElementChild;
    if (!(grid && original)) {
      throw new Error("Missing Card grid");
    }
    grid.replaceChildren();
    const strips = slots.map(({ x, y, v, side, size }) => {
      const card = original.cloneNode(true) as HTMLElement;
      const box = document.createElement("div");
      box.style.cssText = `position:absolute;overflow:hidden;left:${x}px;top:${y}px;width:${v ? 32 : 210}px;height:${v ? 128 : 32}px`;
      card.style.cssText = `position:absolute;width:${v ? 320 : size}px;height:${v ? size : 260}px;max-width:none`;
      box.append(card);
      grid.append(box);
      return { x, y, v, side, size, card };
    });
    function zones(
      rail: Element,
      pos: "top" | "left",
      dim: "height" | "width"
    ) {
      const insert = getComputedStyle(rail, "::before").content !== "none";
      const layer = insert ? "before" : "after";
      const css = getComputedStyle(rail, `::${layer}`);
      if (css.content === "none" || !css.maskImage.includes("20px")) {
        throw new Error("Missing blend on rail");
      }
      const first = Number.parseFloat(css[pos]);
      const seams = [first + 10];
      if (insert) {
        seams.push(first + Number.parseFloat(css[dim]) - 10);
      }
      return { layer, seams };
    }
    const records = strips.map(({ x, y, side, size, card, v }) => {
      const rail = card.querySelectorAll(".wc2-rails > span")[side];
      const dim = v ? "height" : "width";
      const pos = v ? "top" : "left";
      const cut = Number.parseFloat(getComputedStyle(rail)[pos]);
      const start = -cut + 6;
      const cross =
        6 - [0, card.offsetHeight - 20, 0, card.offsetWidth - 20][side];
      const { layer, seams } = zones(rail, pos, dim);
      if (
        seams.some(
          (point) =>
            point < 10 ||
            point + 10 + 6 > (v ? 128 : 210) ||
            point + 10 > rail.getBoundingClientRect()[dim]
        )
      ) {
        throw new Error(`Clipped blend at ${size}px`);
      }
      return {
        x,
        y,
        side,
        size,
        seams,
        rail,
        layer,
        left: v ? cross : start,
        top: v ? start : cross,
      };
    });
    return records.map(({ rail, layer, left, top, ...row }, i) => {
      rail.classList.add(`test-${layer}`);
      Object.assign(strips[i].card.style, {
        left: `${left}px`,
        top: `${top}px`,
      });
      return row;
    });
  }, layout);
  await page.screenshot({ path: info.outputPath("paint.png") });
  for (const [file, rule] of [
    ["lower", "visibility:hidden"],
    ["upper", "mask-image:none"],
  ]) {
    const style = await page.addStyleTag({
      content: `#joins .test-after::after,#joins .test-before::before{${rule}!important}`,
    });
    await page.screenshot({ path: info.outputPath(`${file}.png`) });
    await style.evaluate((el) => (el as HTMLElement).remove());
  }
  return rows;
}
