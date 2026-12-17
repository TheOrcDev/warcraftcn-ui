"use client";

import { triggerScrollToast } from "@/components/ui/warcraftcn/toast";

// Mount one Sonner <Toaster /> in your app layout before using this trigger.
export default function Dispatch({
  faction = "human",
}: {
  faction?: "human" | "orc" | "elf" | "undead";
}) {
  return (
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
  );
}
