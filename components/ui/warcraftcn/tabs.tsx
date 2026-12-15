import {
  Content as TabsPrimitiveContent,
  List as TabsPrimitiveList,
  Root as TabsPrimitiveRoot,
  Trigger as TabsPrimitiveTrigger,
} from "@radix-ui/react-tabs";
import { cva, type VariantProps } from "class-variance-authority";
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
} from "react";
import { cn } from "@/lib/utils";
import "@/components/ui/warcraftcn/styles/warcraft.css";

const tabVariants = cva("wc-tabs-root flex w-full max-w-full", {
  variants: {
    faction: {
      default: "wc-tabs-default text-white",
      orc: "wc-tabs-orc",
      elf: "wc-tabs-elf",
      human: "wc-tabs-human",
      undead: "wc-tabs-undead",
    },
  },
  defaultVariants: { faction: "default" },
});

// Responsive trigger style enhancements
const triggerVariants = cva(
  "wc-tab-trigger relative flex select-none items-center justify-center whitespace-nowrap font-semibold tracking-wide transition-transform duration-200 sm:max-w-[40px] lg:max-w-[50px]",
  {
    variants: {
      disabled: {
        false: "cursor-pointer",
        true: "cursor-not-allowed bg-gray-300 text-gray-500 opacity-60 dark:bg-neutral-700 dark:text-neutral-400",
      },
    },
    defaultVariants: { disabled: false },
  }
);

type FactionType = "default" | "orc" | "elf" | "human" | "undead";
type TabsProps = Omit<
  ComponentPropsWithoutRef<typeof TabsPrimitiveRoot>,
  "orientation"
> &
  VariantProps<typeof tabVariants> & { faction?: FactionType };

const Tabs = forwardRef<ComponentRef<typeof TabsPrimitiveRoot>, TabsProps>(
  ({ className, faction = "default", ...props }, ref) => (
    <TabsPrimitiveRoot
      className={cn(
        tabVariants({ faction }),
        className,
        "flex w-full max-w-full flex-col data-[orientation='vertical']:flex-row" // responsive: container is full width and stacks on mobile
      )}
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
      "fantasy wc-tab-list no-scrollbar relative bg-transparent",
      // Responsive horizontal scroll for small screens
      "no-scrollbar mb-1 flex w-full gap-1 overflow-x-auto px-1 sm:h-[40px] sm:gap-2 sm:px-0",
      // Responsive: stack vertically for vertical orientation & allow vertical scroll if needed
      "data-[orientation='vertical']:h-auto data-[orientation='vertical']:w-auto data-[orientation='vertical']:flex-col",
      "data-[orientation='vertical']:min-w-[100px] data-[orientation='vertical']:max-w-[240px] data-[orientation='vertical']:overflow-y-auto data-[orientation='vertical']:overflow-x-hidden",
      // For horizontal, allow scroll overflow
      "data-[orientation='horizontal']:overflow-x-auto data-[orientation='horizontal']:overflow-y-hidden",
      className,
      "mb-1"
    )}
    ref={ref}
    style={{
      height: "100%",
    }}
    {...props}
  />
));
TabsList.displayName = "TabsList";

type TabsTriggerProps = ComponentPropsWithoutRef<
  typeof TabsPrimitiveTrigger
> & { disabled?: boolean };

const TabsTrigger = forwardRef<
  ComponentRef<typeof TabsPrimitiveTrigger>,
  TabsTriggerProps
>(({ className, children, disabled = false, ...props }, ref) => (
  <TabsPrimitiveTrigger
    aria-disabled={disabled}
    className={cn(
      triggerVariants({ disabled }),
      // Responsive sizing & padding
      "h-[38px] w-full min-w-0 px-2 text-xs",
      "sm:h-[40px] sm:min-w-[96px] sm:px-2 sm:text-sm",
      "md:h-[44px] md:min-w-[120px] md:px-3 md:text-base",
      "lg:h-[48px] lg:min-w-[140px] lg:px-6 lg:text-lg",
      // Stacking/vertical orientation tweaks
      "data-[orientation='vertical']:wc-tab-trigger-vertical data-[orientation='vertical']:my-0 data-[orientation='vertical']:mb-1 data-[orientation='vertical']:h-[38px] data-[orientation='vertical']:min-h-[38px] data-[orientation='vertical']:w-full data-[orientation='vertical']:min-w-[100px] data-[orientation='vertical']:max-w-full data-[orientation='vertical']:justify-start data-[orientation='vertical']:rounded-l-lg data-[orientation='vertical']:border-transparent data-[orientation='vertical']:border-l-4 data-[orientation='vertical']:border-solid data-[orientation='vertical']:px-2 data-[orientation='vertical']:text-left data-[orientation='vertical']:text-xs data-[orientation='vertical']:sm:mb-[2px] data-[orientation='vertical']:md:px-4 data-[orientation='vertical']:md:text-base data-[orientation='vertical']:lg:px-6 data-[orientation='vertical']:lg:text-lg",
      className
    )}
    disabled={disabled}
    ref={ref}
    tabIndex={disabled ? -1 : undefined}
    {...props}
  >
    <span className={cn("tab-label tab-label-base relative truncate")}>
      {children}
    </span>
    <span className="tab-burst" />
  </TabsPrimitiveTrigger>
));
TabsTrigger.displayName = "TabsTrigger";

// Responsive content panel sizing and paddings
const TabsContent = forwardRef<
  ComponentRef<typeof TabsPrimitiveContent>,
  ComponentPropsWithoutRef<typeof TabsPrimitiveContent>
>(({ className, ...props }, ref) => (
  <TabsPrimitiveContent
    className={cn(
      "wc-tab-content relative min-h-[140px] flex-1 overflow-x-auto bg-center bg-cover bg-no-repeat p-2 text-[#f3e7c4] md:w-full",
      // Adaptive paddings and height for each breakpoint
      "sm:min-h-[180px] sm:p-4",
      "md:min-h-[220px] md:p-6",
      "lg:min-h-[360px] lg:p-20",
      "lg:data-[orientation='vertical']:w-[400px]",
      // Allow responsive vertical orientation height
      "data-[orientation='vertical']:h-auto data-[orientation='vertical']:min-h-[140px]",
      className
    )}
    ref={ref}
    {...props}
  />
));
TabsContent.displayName = "TabsContent";

export { Tabs, TabsContent, TabsList, TabsTrigger };
