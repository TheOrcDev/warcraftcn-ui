"use client";

import {
  Content as TooltipPrimitiveContent,
  Portal as TooltipPrimitivePortal,
  Provider as TooltipPrimitiveProvider,
  Root as TooltipPrimitiveRoot,
  Trigger as TooltipPrimitiveTrigger,
} from "@radix-ui/react-tooltip";
import { cva, type VariantProps } from "class-variance-authority";
import { type ComponentProps, createContext, useContext } from "react";

import { cn } from "@/lib/utils";

import "@/components/ui/warcraftcn/styles/warcraft.css";

type TooltipVariant = "default" | "uncommon" | "rare" | "epic" | "legendary";

const TooltipVariantContext = createContext<TooltipVariant>("default");

const tooltipContentVariants = cva(
  "fantasy wc-tooltip-base z-50 w-fit max-w-xs rounded px-4 py-3 text-amber-100 text-sm",
  {
    variants: {
      variant: {
        default: "wc-tooltip",
        uncommon: "wc-tooltip-uncommon",
        rare: "wc-tooltip-rare",
        epic: "wc-tooltip-epic",
        legendary: "wc-tooltip-legendary",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

const TOOLTIP_TITLE_COLORS: Record<TooltipVariant, string> = {
  default: "text-amber-400",
  uncommon: "text-green-400",
  rare: "text-blue-400",
  epic: "text-purple-400",
  legendary: "text-orange-400",
};

function TooltipProvider({
  delayDuration = 0,
  ...props
}: ComponentProps<typeof TooltipPrimitiveProvider>) {
  return (
    <TooltipPrimitiveProvider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  );
}

function Tooltip({ ...props }: ComponentProps<typeof TooltipPrimitiveRoot>) {
  return (
    <TooltipProvider>
      <TooltipPrimitiveRoot data-slot="tooltip" {...props} />
    </TooltipProvider>
  );
}

function TooltipTrigger({
  ...props
}: ComponentProps<typeof TooltipPrimitiveTrigger>) {
  return <TooltipPrimitiveTrigger data-slot="tooltip-trigger" {...props} />;
}

function TooltipContent({
  className,
  variant = "default",
  sideOffset = 8,
  children,
  ...props
}: ComponentProps<typeof TooltipPrimitiveContent> &
  VariantProps<typeof tooltipContentVariants>) {
  return (
    <TooltipPrimitivePortal>
      <TooltipPrimitiveContent
        className={cn(
          tooltipContentVariants({ variant }),
          "fade-in-0 zoom-in-95 data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 animate-in data-[state=closed]:animate-out",
          "data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
          className
        )}
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        {...props}
      >
        <TooltipVariantContext.Provider value={variant ?? "default"}>
          {children}
        </TooltipVariantContext.Provider>
      </TooltipPrimitiveContent>
    </TooltipPrimitivePortal>
  );
}

function TooltipTitle({ className, ...props }: ComponentProps<"p">) {
  const variant = useContext(TooltipVariantContext);

  return (
    <p
      className={cn("font-bold", TOOLTIP_TITLE_COLORS[variant], className)}
      data-slot="tooltip-title"
      {...props}
    />
  );
}

function TooltipBody({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn("mt-1 text-amber-100/80 text-xs", className)}
      data-slot="tooltip-body"
      {...props}
    />
  );
}

export {
  Tooltip,
  TooltipBody,
  TooltipContent,
  TooltipProvider,
  TooltipTitle,
  TooltipTrigger,
  tooltipContentVariants,
};
