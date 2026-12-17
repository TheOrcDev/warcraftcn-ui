"use client";

import { Label } from "@/components/ui/warcraftcn/label";

export default function Example() {
  return (
    <div className="grid w-full max-w-xs gap-3">
      <Label className="text-inherit" htmlFor="town" required>
        Settlement
      </Label>
      <input
        className="min-h-11 w-full border px-2"
        id="town"
        name="town"
        required
      />
    </div>
  );
}
