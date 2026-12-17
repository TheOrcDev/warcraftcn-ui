"use client";

import { useState } from "react";
import { Button } from "@/components/ui/warcraftcn/button";

export default function Rally() {
  const [ready, setReady] = useState(false);
  return (
    <div className="grid justify-items-center gap-4">
      <Button
        aria-pressed={ready}
        art="v2"
        onClick={() => setReady(!ready)}
        type="button"
      >
        Rally troops
      </Button>
      <output>{ready ? "Troops assembled" : "Awaiting orders"}</output>
    </div>
  );
}
