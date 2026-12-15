"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import type * as React from "react";

import { cn } from "@/lib/utils";

import "@/components/ui/warcraftcn/styles/warcraft.css";

const checkboxVariants = cva(
  "fantasy mb-2 inline-flex cursor-pointer select-none items-center gap-3 font-bold",
  {
    variants: {
      faction: {
        default: "text-yellow-800 dark:text-yellow-100",
        orc: "text-red-700 dark:text-red-100",
        elf: "text-green-700 dark:text-green-100",
        human: "text-blue-700 dark:text-blue-100",
        undead: "text-purple-700 dark:text-purple-100",
      },
    },
    defaultVariants: {
      faction: "default",
    },
  }
);

type Faction = "default" | "orc" | "elf" | "human" | "undead";

interface CheckboxProps
  extends Omit<
      React.ComponentProps<typeof CheckboxPrimitive.Root>,
      "children" | "asChild"
    >,
    VariantProps<typeof checkboxVariants> {
  children?: React.ReactNode;
  faction?: Faction;
}

function Checkbox({
  faction = "default",
  children,
  className,
  disabled,
  id,
  ...props
}: CheckboxProps) {
  return (
    <label
      className={cn(
        checkboxVariants({ faction }),
        disabled && "cursor-not-allowed opacity-50"
      )}
      htmlFor={id}
    >
      <CheckboxPrimitive.Root
        className={cn("wc-checkbox", `wc-checkbox-${faction}`, className)}
        data-slot="checkbox"
        disabled={disabled}
        id={id}
        {...props}
      >
        <CheckboxPrimitive.Indicator />
      </CheckboxPrimitive.Root>
      {children}
    </label>
  );
}

export type { CheckboxProps, Faction };
export { Checkbox, checkboxVariants };
