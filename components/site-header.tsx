import Link from "next/link";
import { navItems } from "@/config/nav-items";
import MobileNav from "./mobile-nav";
import { ModeSwitcher } from "./mode-switcher";
import { SearchDocumentation } from "./search-documentation";

export function SiteHeader() {
  return (
    <header className="site-bar sticky top-0 z-50">
      <div className="mx-auto flex min-h-14 max-w-[1400px] flex-wrap items-center justify-between gap-x-2 px-2 md:gap-x-5 md:px-6">
        <Link className="site-brand wc2-plaque hidden md:grid" href="/">
          Warcraftcn
        </Link>
        <div className="md:hidden">
          <MobileNav />
        </div>
        <nav aria-label="Main" className="hidden gap-5 lg:flex">
          {navItems.header.map((item) => (
            <Link href={item.href} key={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <SearchDocumentation />
        <ModeSwitcher />
        <a
          className="hidden lg:block"
          href="https://github.com/TheOrcDev/warcraftcn-ui"
        >
          GitHub
        </a>
      </div>
    </header>
  );
}
