"use client";

import { Skeleton } from "@/components/ui/warcraftcn/skeleton";

export default function Example({
  faction = "human",
}: {
  faction?: "human" | "orc" | "elf" | "undead";
}) {
  return (
    <div className="grid w-full max-w-xs gap-3">
      <span role="status">Loading the roster…</span>
      <div aria-hidden="true" className="flex items-center gap-3">
        <Skeleton
          className="size-12 shrink-0"
          faction={faction}
          variant="circular"
        />
        <Skeleton className="h-8 flex-1" faction={faction} />
      </div>
    </div>
  );
}
