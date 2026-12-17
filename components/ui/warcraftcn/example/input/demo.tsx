"use client";

import { Input } from "@/components/ui/warcraftcn/input";

export default function Example() {
  return (
    <label className="grid w-full max-w-xs gap-2" htmlFor="scout">
      Scout name
      <Input
        autoComplete="nickname"
        className="w-full focus-visible:outline-2 focus-visible:outline-blue-500"
        id="scout"
        maxLength={24}
        name="scout"
        required
      />
    </label>
  );
}
