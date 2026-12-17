"use client";

import { Spinner } from "@/components/ui/warcraftcn/spinner";

export default function Example() {
  return (
    <div className="flex items-center gap-3" role="status">
      <Spinner aria-hidden="true" /> Recruiting scouts…
    </div>
  );
}
