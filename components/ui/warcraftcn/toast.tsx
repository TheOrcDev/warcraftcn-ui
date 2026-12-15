import { cva } from "class-variance-authority";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import "@/components/ui/warcraftcn/styles/warcraft.css";

const SCROLL_THEMES = {
  default: {
    handleClass: "scroll-handle-default",
    centerBgClass: "scroll-center-default",
  },
  human: {
    handleClass: "scroll-handle-human",
    centerBgClass: "scroll-center-human",
  },
  undead: {
    handleClass: "scroll-handle-undead",
    centerBgClass: "scroll-center-undead",
  },
  orc: {
    handleClass: "scroll-handle-orc",
    centerBgClass: "scroll-center-orc",
  },
  elf: {
    handleClass: "scroll-handle-elf",
    centerBgClass: "scroll-center-elf",
  },
} as const;

const toastTextVariants = cva(
  "flex h-full w-full flex-col items-center justify-center px-2 py-2 text-center font-serif",
  {
    variants: {
      variant: {
        default: "text-[#211306]",
        success: "text-green-900",
        error: "text-red-900",
        warning: "text-yellow-950",
        info: "text-blue-950",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

const iconVariants = cva("mr-1 inline shrink-0 align-middle", {
  variants: {
    variant: {
      default: "text-[#332211]",
      success: "text-green-800",
      error: "text-red-800",
      warning: "text-yellow-900",
      info: "text-blue-900",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

const scrollTransition = {
  type: "tween" as const,
  ease: "easeInOut" as const,
  duration: 0.8,
};

const VARIANT_ICON = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
} as const;

type ScrollFaction = keyof typeof SCROLL_THEMES;
type ToastVariant = "default" | "success" | "error" | "warning" | "info";
type ToastPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

interface ScrollToastProps {
  actionLabel?: string;
  description?: string;
  dismissible?: boolean;
  durationMs: number;
  faction?: ScrollFaction;
  id: string;
  message?: string;
  onAction?: () => void;
  title?: string;
  variant?: ToastVariant;
}

const ScrollToast: React.FC<ScrollToastProps> = ({
  id,
  message,
  durationMs,
  faction = "default",
  variant = "default",
}) => {
  const [phase, setPhase] = useState(0);

  // Memoize theme lookup for consistency/perf
  const theme = useMemo(
    () => SCROLL_THEMES[faction] ?? SCROLL_THEMES.default,
    [faction]
  );
  // Memoize icon for this variant
  const Icon = useMemo(() => {
    if (variant && variant !== "default" && VARIANT_ICON[variant]) {
      return VARIANT_ICON[variant];
    }
    return null;
  }, [variant]);

  useEffect(() => {
    const ENTER_MS = 600;
    const EXIT_MS = Math.max(ENTER_MS + 200, durationMs - 1200);
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setPhase(1), ENTER_MS));
    timers.push(setTimeout(() => setPhase(2), EXIT_MS));
    timers.push(setTimeout(() => toast.dismiss(id), durationMs));
    return () => timers.forEach(clearTimeout);
  }, [id, durationMs]);

  return (
    <div
      className={cn(
        "pointer-events-auto relative mx-auto flex h-28 w-[300px] justify-center"
      )}
    >
      <motion.div className="flex h-full items-center">
        <motion.div
          className={cn("z-20 h-full w-5 shrink-0", theme.handleClass)}
          layout
          transition={scrollTransition}
        />
        <motion.div
          animate={{ width: phase === 1 ? 264 : 0 }}
          className={cn(
            "relative z-10 -mx-2 h-[100px] shrink-0 overflow-hidden",
            theme.centerBgClass
          )}
          initial={{ width: 0 }}
          layout
          transition={scrollTransition}
        >
          <motion.div
            animate={{
              opacity: phase === 1 ? 1 : 0,
              scale: phase === 1 ? 1 : 0.95,
              filter: phase === 1 ? "blur(0px)" : "blur(4px)",
            }}
            className={toastTextVariants({ variant })}
            initial={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
            transition={{
              duration: 0.5,
              delay: phase === 1 ? 0.25 : 0,
              ease: "easeInOut",
            }}
          >
            <div className="flex w-full flex-row items-center justify-center gap-1">
              {Icon && (
                <Icon
                  aria-hidden="true"
                  className={iconVariants({ variant })}
                  size={18}
                />
              )}
              <span className="fantasy truncate align-middle text-xs leading-snug">
                {message}
              </span>
            </div>
          </motion.div>
        </motion.div>
        <motion.div
          className={cn(
            "z-20 h-full w-5 shrink-0",
            theme.handleClass,
            "scroll-handle-flip"
          )}
          layout
          transition={scrollTransition}
        />
      </motion.div>
    </div>
  );
};

interface TriggerOptions {
  actionLabel?: string;
  description?: string;
  dismissible?: boolean;
  durationMs?: number;
  faction?: ScrollFaction;
  message?: string;
  onAction?: () => void;
  position?: ToastPosition;
  title?: string;
  variant?: ToastVariant;
}

const triggerScrollToast = ({
  message = "",
  durationMs = 5000,
  faction,
  position = "top-center",
  variant = "default",
}: TriggerOptions = {}) => {
  toast.custom(
    (id) => (
      <ScrollToast
        durationMs={durationMs}
        faction={faction}
        id={String(id)}
        message={message}
        variant={variant}
      />
    ),
    {
      duration: durationMs,
      position,
    }
  );
};

export { triggerScrollToast };
