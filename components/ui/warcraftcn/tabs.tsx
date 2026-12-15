"use client";

import {
  Content as TabsPrimitiveContent,
  List as TabsPrimitiveList,
  Root as TabsPrimitiveRoot,
  Trigger as TabsPrimitiveTrigger,
} from "@radix-ui/react-tabs";
import { cva } from "class-variance-authority";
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

const triggerVariants = cva("wc2-frame wc2-tab", {
  variants: {
    disabled: { true: "cursor-not-allowed", false: "cursor-pointer" },
  },
});

type TabsTriggerProps = ComponentPropsWithoutRef<typeof TabsPrimitiveTrigger>;

const TabsTrigger = forwardRef<
  ComponentRef<typeof TabsPrimitiveTrigger>,
  TabsTriggerProps
>(({ className, children, disabled = false, onFocus, ...props }, ref) => (
  <TabsPrimitiveTrigger
    aria-disabled={disabled}
    className={cn(triggerVariants({ disabled }), className)}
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

const TabsContent = forwardRef<
  ComponentRef<typeof TabsPrimitiveContent>,
  ComponentPropsWithoutRef<typeof TabsPrimitiveContent>
>(({ className, children, ...props }, ref) => (
  <TabsPrimitiveContent
    className={cn("wc2-frame wc2-tab-panel", className)}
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
