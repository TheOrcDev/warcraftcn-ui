import { readFileSync } from "node:fs";
import { artURL, rewriteUrls } from "@/registry/art.mjs";

// Preview and local builds must serve their own hashes before the live site has them.
const localArt = process.env.VERCEL_ENV !== "production";
const stonePath = /\/(human|night-elf|undead)\/stone-fill@([12])x\./;
const stone: Record<string, string> = {};
const previewCss = rewriteUrls(
  ["button", "card"]
    .map((part) =>
      readFileSync(`components/ui/warcraftcn/styles/v2/${part}.css`, "utf8")
    )
    .join("\n"),
  (_token: string, url: string) => {
    const match = artURL.exec(url);
    if (!match) {
      throw new Error("Unexpected art URL in kit styles");
    }
    const tile = stonePath.exec(match[1]);
    if (tile) {
      stone[tile[1] + tile[2]] = localArt ? match[1] : url;
    }
    return `url(${match[1]})`;
  }
);

export function PreviewArt() {
  return localArt ? <style>{previewCss}</style> : null;
}

// A classic inline script waits for preceding stylesheets. This async script
// starts the tile while CSS is in flight, before hydration bundles compete for it.
export function StonePreload() {
  return (
    <script
      async
      data-tiles={JSON.stringify(stone)}
      fetchPriority="high"
      src="/preload-stone.7c62359654c1.js"
    />
  );
}
