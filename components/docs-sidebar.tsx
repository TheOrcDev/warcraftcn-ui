"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Card } from "@/components/ui/warcraftcn/card";
import "./docs-navigation.css";

const groups = {
  Library: ["Docs", "Components"],
  Controls: ["button", "checkbox", "input", "radio-group", "textarea"],
  Navigation: ["accordion", "dropdown-menu", "pagination", "tabs"],
  Display: ["avatar", "badge", "card", "cursor", "label"],
  Feedback: ["skeleton", "spinner", "toast", "tooltip"],
};

function destination(item: string) {
  if (item === "Docs") {
    return "/docs";
  }
  if (item === "Components") {
    return "/docs/components";
  }
  return `/docs/components/${item}`;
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
                  {item
                    .split("-")
                    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                    .join(" ")}
                </Link>
              );
            })}
          </section>
        ))}
      </nav>
    </Card>
  );
}
