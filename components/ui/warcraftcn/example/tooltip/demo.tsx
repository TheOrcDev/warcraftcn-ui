"use client";

import { useId, useState } from "react";
import {
  Tooltip,
  TooltipBody,
  TooltipContent,
  TooltipTitle,
  TooltipTrigger,
} from "@/components/ui/warcraftcn/tooltip";

export default function Example() {
  const inventoryId = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="grid justify-items-center gap-3">
      <Tooltip>
        <TooltipTrigger
          aria-controls={inventoryId}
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
      <p hidden={!open} id={inventoryId}>
        Pack, rope and torch
      </p>
    </div>
  );
}
