"use client";

import { Avatar } from "@/components/ui/warcraftcn/avatar";

export default function Example({
  faction = "human",
}: {
  faction?: "human" | "orc" | "elf" | "undead";
}) {
  return (
    <div className="grid justify-items-center gap-3">
      <Avatar aria-hidden="true" faction={faction} fallback="NV" size="sm" />
      <span>Nessa Vale</span>
    </div>
  );
}
