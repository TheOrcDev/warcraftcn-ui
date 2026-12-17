"use client";

import { useState } from "react";
import {
  Tooltip,
  TooltipBody,
  TooltipContent,
  TooltipTitle,
  TooltipTrigger,
} from "@/components/ui/warcraftcn/tooltip";

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid justify-items-center gap-3">
      <Tooltip>
        <TooltipTrigger
          aria-expanded={open}
          className="min-h-11 underline"
          onClick={() => setOpen(!open)}
        >
          Inventory
        </TooltipTrigger>
        <TooltipContent variant="rare">
          <TooltipTitle>Field pack</TooltipTitle>
          <TooltipBody>Six slots available</TooltipBody>
        </TooltipContent>
      </Tooltip>
      {open && <p>Pack, rope and torch</p>}
    </div>
  );
}
