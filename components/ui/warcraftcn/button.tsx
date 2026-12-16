import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import {
  Children,
  type ComponentProps,
  cloneElement,
  type ReactElement,
} from "react";

import { cn } from "@/lib/utils";

import { TouchAction } from "./button-touch";

import "./styles/button.css";

// Keep standalone v1 class consumers (including Pagination) on their original styles.
const buttonVariants = cva(
  "fantasy inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium text-sm outline-none transition-all duration-100 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95 active:shadow-inner active:brightness-75 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-center bg-cover bg-no-repeat px-5 py-4 text-white hover:brightness-110",
        frame:
          "bg-center bg-cover bg-no-repeat text-white hover:brightness-110",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

type Faction = "default" | "human" | "orc" | "elf" | "night-elf" | "undead";

const V2_RACES = new Set(["human", "night-elf", "elf", "orc", "undead"]);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    faction?: Faction;
    art?: "v2";
    "data-wc2-race"?: Faction;
    size?: "sm" | "default" | "lg";
    command?: boolean;
  };

type SlotChild = ReactElement<ComponentProps<"a">>;

function disabledProps(child: SlotChild) {
  const inert = { "aria-disabled": true, onClick: undefined };
  return child.type === "a" || "href" in child.props
    ? { ...inert, href: undefined, role: "link", tabIndex: 0 }
    : inert;
}

function isUnavailable(props: ButtonProps, child: SlotChild | null) {
  return (
    props.disabled ||
    [true, "true"].includes(
      props["aria-disabled"] ?? child?.props["aria-disabled"] ?? false
    )
  );
}

function commandRecipe(unavailable: boolean, armed: boolean) {
  if (unavailable) {
    return "disabled";
  }
  return armed ? "armed" : "normal";
}

function buttonPaint(art?: "v2", faction?: Faction, command?: boolean) {
  const race = faction === "default" ? undefined : faction;
  const v2 = art && !command && V2_RACES.has(race ?? "human");
  return {
    "data-tile": command ? undefined : "enamel",
    "data-art": v2 ? art : undefined,
    "data-class": v2 ? "control" : undefined,
    "data-wc2-race": race,
  };
}

function Button({
  art,
  className,
  children,
  variant,
  asChild = false,
  "data-wc2-race": race,
  faction = race,
  size = "default",
  command,
  disabled,
  type,
  ...props
}: ButtonProps) {
  const child = asChild ? (Children.only(children) as SlotChild) : null;
  const unavailable = isUnavailable({ disabled, ...props }, child);
  const armed =
    command && [true, "true"].includes(props["aria-pressed"] ?? false);
  const recipe = variant === "frame" ? "crest" : "key";

  const paint = buttonPaint(art, faction, command);
  const content = (
    <>
      <span aria-hidden="true" className="wc2-face" />
      {paint["data-art"] && (
        <>
          <span aria-hidden="true" className="wc2-glow" />
          <span aria-hidden="true" className="wc2-mark">
            <span />
            <span />
            <span />
            <span />
          </span>
          {recipe === "crest" && (
            <span aria-hidden="true" className="wc2-orn" />
          )}
        </>
      )}
      <span className="wc2-label">
        {child ? child.props.children : children}
        {armed && " · Armed"}
      </span>
      {armed && !unavailable && (
        <span aria-hidden="true" className="wc2-mark" data-sprite="spark" />
      )}
    </>
  );
  const Comp = asChild ? Slot.Root : "button";
  const button = (
    <Comp
      {...props}
      aria-disabled={unavailable || undefined}
      className={cn("wc2 wc2-frame wc2-button", className)}
      {...paint}
      data-recipe={command ? commandRecipe(unavailable, !!armed) : recipe}
      data-rule="action"
      data-size={size}
      data-slot="button"
      onClick={unavailable ? undefined : props.onClick}
      {...(!asChild && { disabled, type: unavailable ? "button" : type })}
    >
      {child
        ? cloneElement(child, unavailable ? disabledProps(child) : {}, content)
        : content}
    </Comp>
  );
  return paint["data-art"] ? (
    <TouchAction disabled={!!unavailable}>{button}</TouchAction>
  ) : (
    button
  );
}

function PassiveCommand({
  children,
  className,
  faction,
  ...props
}: ComponentProps<"span"> & { faction?: Faction }) {
  return (
    <span
      {...props}
      className={cn("wc2 wc2-frame wc2-button", className)}
      data-recipe="passive"
      data-rule="base"
      data-wc2-race={faction === "default" ? undefined : faction}
    >
      <span aria-hidden="true" className="wc2-face" />
      <span className="wc2-label">{children}</span>
    </span>
  );
}

export { Button, buttonVariants, PassiveCommand };
