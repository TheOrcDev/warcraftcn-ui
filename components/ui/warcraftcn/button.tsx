import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import {
  Children,
  type ComponentProps,
  cloneElement,
  type ReactElement,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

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

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    faction?: Faction;
    size?: "sm" | "default" | "lg";
    command?: boolean;
  };

const disabledLink = {
  "aria-disabled": true,
  href: undefined,
  onClick: undefined,
  role: "link",
  tabIndex: 0,
};

function commandRecipe(unavailable: boolean, armed: boolean) {
  if (unavailable) {
    return "disabled";
  }
  return armed ? "armed" : "normal";
}

function Button({
  className,
  children,
  variant,
  asChild = false,
  faction,
  size = "default",
  command,
  disabled,
  ...props
}: ButtonProps) {
  const child = asChild
    ? (Children.only(children) as ReactElement<ComponentProps<"a">>)
    : null;
  const unavailable =
    disabled ||
    [true, "true"].includes(
      props["aria-disabled"] ?? child?.props["aria-disabled"] ?? false
    );
  const armed =
    command && [true, "true"].includes(props["aria-pressed"] ?? false);
  const recipe = variant === "frame" ? "crest" : "key";

  const content = (
    <>
      <span aria-hidden="true" className="wc2-face" />
      <span className="wc2-label">
        {child ? child.props.children : children}
        {armed && " · Armed"}
      </span>
      {armed && !unavailable && (
        <span aria-hidden="true" className="wc2-mark" data-sprite="spark" />
      )}
    </>
  );
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      {...props}
      aria-disabled={unavailable || undefined}
      className={cn("wc2 wc2-frame wc2-button", className)}
      data-recipe={command ? commandRecipe(unavailable, !!armed) : recipe}
      data-rule="action"
      data-size={size}
      data-slot="button"
      data-tile={command ? undefined : "enamel"}
      data-wc2-race={faction === "default" ? undefined : faction}
      disabled={asChild ? undefined : disabled}
      onClick={unavailable ? undefined : props.onClick}
      type={unavailable ? "button" : props.type}
    >
      {child
        ? cloneElement(child, unavailable ? disabledLink : {}, content)
        : content}
    </Comp>
  );
}

function PassiveCommand({ children }: { children: ReactNode }) {
  return (
    <span
      className="wc2 wc2-frame wc2-button"
      data-recipe="passive"
      data-rule="base"
    >
      <span aria-hidden="true" className="wc2-face" />
      <span className="wc2-label">{children}</span>
    </span>
  );
}

export { Button, buttonVariants, PassiveCommand };
