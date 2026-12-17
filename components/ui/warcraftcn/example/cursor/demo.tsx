"use client";

import { Cursor } from "@/components/ui/warcraftcn/cursor";

export default function Example({
  faction = "human",
}: {
  faction?: "human" | "orc" | "elf" | "undead";
}) {
  return (
    <Cursor className="p-5 text-center" faction={faction}>
      Move your pointer over the scouting area.
    </Cursor>
  );
}
