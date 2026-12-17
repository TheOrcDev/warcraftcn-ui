"use client";

import { Checkbox } from "@/components/ui/warcraftcn/checkbox";

export default function Example({
  faction = "human",
}: {
  faction?: "human" | "orc" | "elf" | "undead";
}) {
  return (
    <Checkbox
      className="focus-visible:outline-2"
      defaultChecked
      faction={faction}
      id="rally"
    >
      Rally new recruits
    </Checkbox>
  );
}
