"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Card } from "@/components/ui/warcraftcn/card";
import catalog from "@/config/catalog.json";
import "./docs-navigation.css";

const groups = {
  Library: ["Docs", "Components"],
  ...catalog,
};

function destination(item: string) {
  if (item === "Docs") {
    return "/docs";
  }
  if (item === "Components") {
    return "/docs/components";
  }
  return `/docs/components/${item.toLowerCase().replaceAll(" ", "-")}`;
}

export function DocsSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <Card art="v2" className="guide-book" data-wc2-theme="dark">
      <nav aria-label="Documentation" className="guide-index">
        {Object.entries(groups).map(([name, items]) => (
          <section key={name}>
            <h2>{name}</h2>
            <div aria-hidden="true" className="wc2-divider" />
            {items.map((item) => {
              const href = destination(item);
              return (
                <Link
                  aria-current={path === href ? "page" : undefined}
                  href={href}
                  key={item}
                  onClick={onNavigate}
                  ref={
                    path === href
                      ? (link) => {
                          const list = link?.closest("nav");
                          if (list && link) {
                            const offset =
                              link.getBoundingClientRect().top -
                              list.getBoundingClientRect().top;
                            if (
                              offset < 0 ||
                              offset + link.offsetHeight > list.clientHeight
                            ) {
                              list.scrollTop += offset - list.clientHeight / 2;
                            }
                          }
                        }
                      : undefined
                  }
                >
                  {item}
                </Link>
              );
            })}
          </section>
        ))}
      </nav>
    </Card>
  );
}
