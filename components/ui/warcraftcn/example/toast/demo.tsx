"use client";

import { Toaster } from "sonner";
import { triggerScrollToast } from "@/components/ui/warcraftcn/toast";

export default function Example({
  faction = "human",
}: {
  faction?: "human" | "orc" | "elf" | "undead";
}) {
  return (
    <>
      <Toaster />
      <button
        className="min-h-11 underline"
        onClick={() =>
          triggerScrollToast({
            faction,
            message: "Orders sent",
            variant: "success",
          })
        }
        type="button"
      >
        Send orders
      </button>
    </>
  );
}
