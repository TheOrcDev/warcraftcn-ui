"use client";

import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/warcraftcn/dropdown-menu";

export default function Example() {
  const [order, setOrder] = useState("Awaiting orders");
  return (
    <div className="grid justify-items-center gap-3">
      <DropdownMenu>
        <DropdownMenuTrigger className="min-h-11 px-4 underline">
          Orders
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setOrder("Scout")}>
            Scout
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setOrder("Defend")}>
            Defend
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <output>{order}</output>
    </div>
  );
}
