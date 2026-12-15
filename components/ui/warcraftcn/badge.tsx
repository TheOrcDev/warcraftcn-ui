import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "@/lib/utils";

import "@/components/ui/warcraftcn/styles/warcraft.css";

const badgeVariants = cva(
  "fantasy inline-flex items-center gap-1.5 border-solid transition-all duration-100 [border-image-repeat:stretch] focus:outline-none focus:ring-2 focus:ring-amber-500/50",
  {
    variants: {
      variant: {
        default:
          "wc-btn-border-frame text-amber-100 [border-image-slice:16_fill] [text-shadow:0_0_8px_rgba(251,191,36,0.4)]",
        secondary: "wc-btn-border text-slate-200 [border-image-slice:16_fill]",
        destructive:
          "wc-btn-border-frame text-red-200 brightness-75 hue-rotate-[320deg] [border-image-slice:16_fill] [text-shadow:0_0_8px_rgba(239,68,68,0.4)]",
        outline:
          "border-amber-900/50 bg-black/40 text-amber-200/80 hover:bg-black/60",
      },
      size: {
        default: "border-[3px] px-3 py-1 text-xs",
        sm: "border-[2px] px-2 py-0.5 text-[10px]",
        lg: "border-[4px] px-4 py-1.5 text-sm",
      },
      faction: {
        none: "",
        alliance:
          "border-blue-900/50 bg-blue-950/40 text-blue-100 [text-shadow:0_0_10px_rgba(59,130,246,0.5)]",
        horde:
          "border-red-900/50 bg-red-950/40 text-red-100 [text-shadow:0_0_10px_rgba(239,68,68,0.5)]",
      },
      shape: {
        default: "rounded-md",
        shield: "rounded-t-sm rounded-b-xl border-b-[5px]",
        banner: "clip-path-banner rounded-none",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      faction: "none",
      shape: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  asChild?: boolean;
}

function Badge({
  className,
  variant,
  size,
  faction,
  shape,
  asChild = false,
  children,
  ...props
}: BadgeProps) {
  const Comp = asChild ? Slot : "div";

  return (
    <Comp
      className={cn(
        badgeVariants({ variant, size, faction, shape }),
        className
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}

Badge.displayName = "Badge";

export { Badge, badgeVariants };
