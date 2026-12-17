import { readFileSync } from "node:fs";
import { Analytics } from "@vercel/analytics/next";
import { RootProvider } from "fumadocs-ui/provider/next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import SearchDialog from "@/components/search";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import { restoreRace } from "@/config/races";

import { artURL, rewriteUrls } from "@/registry/art.mjs";
import "./global.css";
// Share the Card module with the drawer instead of inlining its artwork twice.
import "@/components/ui/warcraftcn/styles/card.css";
import "./site.css";
import type { Metadata } from "next";

const command = localFont({
  src: "../node_modules/@fontsource/marcellus/files/marcellus-latin-400-normal.woff2",
  weight: "400",
  variable: "--site-command",
  adjustFontFallback: "Times New Roman",
});
const prose = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-400-normal.woff2",
      weight: "400",
    },
    {
      path: "../node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-500-normal.woff2",
      weight: "500",
    },
    {
      path: "../node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-700-normal.woff2",
      weight: "700",
    },
  ],
  variable: "--site-prose",
  adjustFontFallback: "Arial",
});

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

// The settings and example Cards can be the largest mobile paint.
// Start it before layout, after restoring the race, using the same hashes as CSS.
const preloadStone = `
if (["/", "/docs/components/card"].includes(location.pathname)) {
  const tiles = ${JSON.stringify(stone)};
  const race = document.documentElement.dataset.wc2Race;
  const href = tiles[race + (window.devicePixelRatio > 1 ? 2 : 1)];
  if (href) {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = href;
    link.fetchPriority = "high";
    document.head.append(link);
  }
}`;

export const metadata: Metadata = {
  title: "warcraftcn - Warcraft UI components",
  description:
    "A set of components inspired by classic Warcraft III RTS UI aesthetics. Open source, copy paste ready. Works with your favorite frameworks. Fan made. No affiliation.",
  openGraph: {
    images: "/warcraftcn-og.png",
  },
};

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <html
      className={`${command.variable} ${prose.variable}`}
      data-wc2-race="human"
      lang="en"
      suppressHydrationWarning
    >
      <head>
        <script>{restoreRace + preloadStone}</script>
      </head>
      <body className="flex min-h-screen flex-col overflow-x-hidden">
        {localArt && <style>{previewCss}</style>}
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          disableTransitionOnChange
          enableSystem
        >
          <RootProvider
            search={{
              SearchDialog,
            }}
          >
            <SiteHeader />
            <div className="mx-auto w-full max-w-[1400px] flex-1 border-r border-l">
              {children}
            </div>
            <Toaster
              closeButton={false}
              expand={false}
              position="top-right"
              richColors={false}
              toastOptions={{
                className: "scroll-toast-wrapper",
              }}
              visibleToasts={5}
            />
            {process.env.VERCEL && <Analytics />}
          </RootProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
