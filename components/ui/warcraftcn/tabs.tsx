"use client";

import { cva } from "class-variance-authority";
import { Tabs as Primitive } from "radix-ui";
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  cloneElement,
  forwardRef,
  isValidElement,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import "./styles/tabs.css";

const {
  Root: TabsPrimitiveRoot,
  List: TabsPrimitiveList,
  Trigger: TabsPrimitiveTrigger,
  Content: TabsPrimitiveContent,
} = Primitive;

// Responsive trigger style enhancements
const triggerVariants = cva(
  "wc2-frame wrap-anywhere forced-colors:aria-selected:[&>.wc2-label]:underline",
  {
    variants: {
      disabled: {
        false:
          "cursor-pointer aria-[selected=false]:text-(--wc2-label) aria-[selected=false]:hover:text-amber-200",
        true: "cursor-not-allowed text-(--wc2-muted) forced-colors:text-[GrayText]",
      },
    },
    defaultVariants: { disabled: false },
  }
);

type TabsProps = ComponentPropsWithoutRef<typeof TabsPrimitiveRoot> & {
  faction?: "default" | "orc" | "elf" | "night-elf" | "human" | "undead";
};

const Tabs = forwardRef<ComponentRef<typeof TabsPrimitiveRoot>, TabsProps>(
  ({ className, faction = "default", ...props }, ref) => (
    <TabsPrimitiveRoot
      className={cn(
        "wc2 wc2-tabs flex w-full min-w-0 max-w-full flex-col data-[orientation=vertical]:flex-row",
        className
      )}
      data-wc2-race={faction === "default" ? undefined : faction}
      ref={ref}
      {...props}
    />
  )
);
Tabs.displayName = "Tabs";

// Responsive TabsList, keeps scrollability at all sizes and stacks on vertical
type TabsListProps = ComponentPropsWithoutRef<typeof TabsPrimitiveList>;

const TabsList = forwardRef<
  ComponentRef<typeof TabsPrimitiveList>,
  TabsListProps
>(({ className, ...props }, ref) => (
  <TabsPrimitiveList
    className={cn(
      "flex min-w-0 gap-2 overflow-auto p-1 data-[orientation=vertical]:max-w-[45%] data-[orientation=vertical]:flex-col",
      className
    )}
    ref={ref}
    {...props}
  />
));
TabsList.displayName = "TabsList";

// Keep a single slot child and place the decorative plane inside its host.
function painted(children: ReactNode, asChild?: boolean, label = false) {
  const slot =
    asChild && isValidElement<{ children?: ReactNode }>(children)
      ? children
      : null;
  const body = slot ? slot.props.children : children;
  const layers = (
    <>
      <span aria-hidden="true" className="wc2-face" />
      {label ? <span className="wc2-label">{body}</span> : body}
    </>
  );
  return slot ? cloneElement(slot, {}, layers) : layers;
}

type TabsTriggerProps = ComponentPropsWithoutRef<
  typeof TabsPrimitiveTrigger
> & { disabled?: boolean };

const TabsTrigger = forwardRef<
  ComponentRef<typeof TabsPrimitiveTrigger>,
  TabsTriggerProps
>(({ className, children, disabled = false, onFocus, ...props }, ref) => (
  <TabsPrimitiveTrigger
    className={cn(
      triggerVariants({ disabled }),
      "min-h-11 max-w-full flex-[1_0_auto] scroll-m-1 px-4 py-2",
      className
    )}
    data-recipe="tab"
    data-rule="action"
    data-tile="enamel"
    disabled={disabled}
    onFocus={(event) => {
      onFocus?.(event);
      event.currentTarget.scrollIntoView({ block: "nearest" });
    }}
    ref={ref}
    {...props}
  >
    {painted(children, props.asChild, true)}
  </TabsPrimitiveTrigger>
));
TabsTrigger.displayName = "TabsTrigger";

// Responsive content panel sizing and paddings
const TabsContent = forwardRef<
  ComponentRef<typeof TabsPrimitiveContent>,
  ComponentPropsWithoutRef<typeof TabsPrimitiveContent>
>(({ className, children, ...props }, ref) => (
  <TabsPrimitiveContent
    className={cn(
      "wc2-frame wrap-anywhere min-h-36 flex-1 p-6 [font-family:var(--wc2-prose)]",
      className
    )}
    data-recipe="panel"
    data-rule="base"
    data-tile="stone"
    ref={ref}
    {...props}
  >
    {painted(children, props.asChild)}
  </TabsPrimitiveContent>
));
TabsContent.displayName = "TabsContent";

export { Tabs, TabsContent, TabsList, TabsTrigger };
