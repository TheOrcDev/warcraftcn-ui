"use client";

import { Checkbox } from "@/components/ui/warcraftcn/checkbox";

export default function Example({
  faction = "human",
}: {
  faction?: "human" | "orc" | "elf" | "undead";
}) {
  return (
    <div className="dark:bg-stone-100 dark:p-4 dark:[&_label]:text-stone-950">
      <Checkbox
        className="focus-visible:outline-2"
        defaultChecked
        faction={faction}
        id="rally"
      >
        Rally new recruits
      </Checkbox>
    </div>
  );
}
