"use client";

import { Root as LabelPrimitiveRoot } from "@radix-ui/react-label";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "@/lib/utils";

import "@/components/ui/warcraftcn/styles/warcraft.css";

const labelVariants = cva(
  "fantasy select-none font-medium text-sm leading-none",
  {
    variants: {
      variant: {
        default: "text-amber-200 [text-shadow:0_0_6px_rgba(251,191,36,0.25)]",
        muted: "text-amber-200/60",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

type LabelProps = React.ComponentProps<typeof LabelPrimitiveRoot> &
  VariantProps<typeof labelVariants> & {
    required?: boolean;
    disabled?: boolean;
  };

function Label({
  className,
  variant,
  required = false,
  disabled = false,
  children,
  ...props
}: LabelProps) {
  return (
    <LabelPrimitiveRoot
      className={cn(
        labelVariants({ variant }),
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
      data-disabled={disabled || undefined}
      data-slot="label"
      {...props}
    >
      {children}
      {required && (
        <>
          <span
            aria-hidden="true"
            className="ml-1 text-red-500 [text-shadow:0_0_6px_rgba(239,68,68,0.4)]"
          >
            ✦
          </span>
          <span className="sr-only">(required)</span>
        </>
      )}
    </LabelPrimitiveRoot>
  );
}

export type { LabelProps };
export { Label, labelVariants };
