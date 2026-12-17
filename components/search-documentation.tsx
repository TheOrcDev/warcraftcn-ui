"use client";

import { useSearchContext } from "fumadocs-ui/contexts/search";

export function SearchDocumentation() {
  const { setOpenSearch } = useSearchContext();
  return (
    <button
      aria-label="Search documentation"
      className="flex min-h-11 cursor-pointer items-center gap-3 md:ms-auto"
      onClick={() => setOpenSearch(true)}
      type="button"
    >
      Search
      <kbd className="hidden text-sm md:inline">Ctrl/⌘ K</kbd>
    </button>
  );
}
