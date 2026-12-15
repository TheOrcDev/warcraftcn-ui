import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { navItems } from "@/config/nav-items";
import MobileNav from "./mobile-nav";
import { ModeSwitcher } from "./mode-switcher";
import { SearchDocumentation } from "./search-documentation";
import { Skeleton } from "./ui/skeleton";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 flex h-14 w-full max-w-full shrink-0 items-center gap-2 overflow-hidden border-b bg-background/95">
      <div className="flex h-full w-full min-w-0 max-w-[1400px] items-center gap-2 px-2 md:mx-auto md:gap-5 md:border-r md:border-l md:px-6">
        <Link className="hidden items-center gap-2 md:flex" href="/">
          <Image alt="logo" height={32} src="/warcraftcn-logo.png" width={32} />{" "}
          <h2 className="hidden font-bold md:inline-block">warcraftcn/ui</h2>
        </Link>

        <div className="block md:hidden">
          <MobileNav />
        </div>

        <nav className="hidden items-center gap-4 text-sm md:flex">
          {navItems.header.map((item) => (
            <Link
              className="text-foreground transition-colors hover:text-foreground/80"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex w-full min-w-0 items-center justify-between md:ml-auto md:w-fit md:shrink-0 md:gap-2">
          <SearchDocumentation />
          <div className="flex gap-2">
            <Link
              href="https://github.com/TheOrcDev/warcraftcn-ui"
              target="_blank"
            >
              <Button
                className="flex items-center gap-2"
                size="sm"
                variant="ghost"
              >
                <svg className="size-4 fill-current" viewBox="0 0 24 24">
                  <title>GitHub</title>
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                </svg>
                <Suspense fallback={<Skeleton className="h-4 w-12" />}>
                  <StarsCount />
                </Suspense>
              </Button>
            </Link>
            <ModeSwitcher />
          </div>
        </div>
      </div>
    </header>
  );
}

export async function StarsCount() {
  let stars: number;
  try {
    const data = await fetch(
      "https://api.github.com/repos/TheOrcDev/warcraftcn-ui"
    );
    if (!data.ok) {
      return null;
    }
    const json = await data.json();
    if (typeof json?.stargazers_count !== "number") {
      return null;
    }
    stars = json.stargazers_count;
  } catch {
    return null;
  }

  return (
    <span className="w-4 text-muted-foreground text-xs tabular-nums">
      {stars >= 1000 ? `${(stars / 1000).toFixed(1)}k` : stars.toLocaleString()}
    </span>
  );
}
