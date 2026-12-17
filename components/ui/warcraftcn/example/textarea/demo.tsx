"use client";

import { useState } from "react";
import { Textarea } from "@/components/ui/warcraftcn/textarea";

export default function Example() {
  const [text, setText] = useState("Guard the pass.");
  return (
    <div className="grid w-full max-w-sm gap-2">
      <label htmlFor="dispatch">Dispatch</label>
      <Textarea
        aria-describedby="remaining"
        id="dispatch"
        maxLength={160}
        onChange={(event) => setText(event.target.value)}
        value={text}
      />
      <span id="remaining">{160 - text.length} characters left</span>
    </div>
  );
}
