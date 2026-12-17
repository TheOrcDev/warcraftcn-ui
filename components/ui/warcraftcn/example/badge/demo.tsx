"use client";

import { Badge } from "@/components/ui/warcraftcn/badge";

export default function Example() {
  return (
    <div className="flex flex-wrap justify-center gap-4">
      <Badge faction="alliance" shape="shield" size="lg">
        Sentinel
      </Badge>
      <Badge faction="horde" shape="banner" size="lg">
        Scout
      </Badge>
    </div>
  );
}
