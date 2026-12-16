import { readFileSync } from "node:fs";
import { Analytics } from "@vercel/analytics/next";
import { RootProvider } from "fumadocs-ui/provider/next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import SearchDialog from "@/components/search";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";

import { artURL, rewriteUrls } from "@/registry/art.mjs";
import "./global.css";
import type { Metadata } from "next";

// Preview and local builds must serve their own hashes before the live site has them.
const localArt =
  process.env.VERCEL_ENV !== "production" &&
  rewriteUrls(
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
      return `url(${match[1]})`;
    }
  );

const inter = localFont({
  src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  weight: "100 900",
  display: "swap",
});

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
    <html className={inter.className} lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col overflow-x-hidden">
        {localArt && <style>{localArt}</style>}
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
