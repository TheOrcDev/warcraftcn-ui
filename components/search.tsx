"use client";

import { useDocsSearch } from "fumadocs-core/search/client";
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SharedProps,
} from "fumadocs-ui/components/dialog/search";
import { useI18n } from "fumadocs-ui/contexts/i18n";

import { useRef } from "react";
import { Kbd } from "@/components/ui/kbd";

const searchDialogItems = [
  {
    label: "Components",
    href: "/docs/components",
  },
];

export default function DefaultSearchDialog(props: SharedProps) {
  const origin = useRef<HTMLElement | null>(null);
  const { locale } = useI18n();
  const { search, setSearch, query } = useDocsSearch({
    type: "fetch",
    locale,
  });

  return (
    <SearchDialog
      isLoading={query.isLoading}
      onSearchChange={setSearch}
      search={search}
      {...props}
    >
      <SearchDialogOverlay />
      <SearchDialogContent
        className="wc2 guide-search fixed top-20 left-1/2 -translate-x-1/2 bg-background md:top-[15%]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          origin.current?.focus({ preventScroll: true });
        }}
        onOpenAutoFocus={() => {
          const el = document.activeElement;
          origin.current = el instanceof HTMLElement ? el : null;
        }}
      >
        <SearchDialogHeader className="guide-query">
          <div aria-hidden="true" className="wc2-divider hidden md:block" />
          <SearchDialogInput
            aria-label="Search documentation"
            placeholder="Search components and guides"
          />
          <SearchDialogClose
            aria-label="Close search"
            className="min-h-11 min-w-11"
          >
            <Kbd>ESC</Kbd>
          </SearchDialogClose>
        </SearchDialogHeader>
        <SearchDialogList items={query.data === "empty" ? null : query.data} />

        {search ? null : (
          <div className="flex flex-col">
            {searchDialogItems.map((item) => (
              <a
                className="px-6 py-3 text-muted-foreground text-sm hover:bg-muted-foreground/30"
                href={item.href}
                key={item.href}
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </SearchDialogContent>
    </SearchDialog>
  );
}
