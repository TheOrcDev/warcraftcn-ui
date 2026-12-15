import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ComponentProps, forwardRef } from "react";
import { buttonVariants } from "@/components/ui/warcraftcn/button";
import { cn } from "@/lib/utils";

import "@/components/ui/warcraftcn/styles/warcraft.css";

const Pagination = ({ className, ...props }: ComponentProps<"nav">) => (
  <nav
    aria-label="pagination"
    className={cn("mx-auto flex w-full justify-center", className)}
    {...props}
  />
);
Pagination.displayName = "Pagination";

const PaginationContent = forwardRef<HTMLUListElement, ComponentProps<"ul">>(
  ({ className, ...props }, ref) => (
    <ul
      className={cn("flex list-none flex-row items-center gap-1", className)}
      ref={ref}
      {...props}
    />
  )
);
PaginationContent.displayName = "PaginationContent";

const PaginationItem = forwardRef<HTMLLIElement, ComponentProps<"li">>(
  ({ className, ...props }, ref) => (
    <li className={cn("", className)} ref={ref} {...props} />
  )
);
PaginationItem.displayName = "PaginationItem";

type PaginationLinkProps = {
  isActive?: boolean;
  disabled?: boolean;
} & ComponentProps<"a">;

const PaginationLink = ({
  className,
  isActive,
  disabled,
  ...props
}: PaginationLinkProps) => (
  <a
    aria-current={isActive ? "page" : undefined}
    aria-disabled={disabled ? "true" : undefined}
    className={cn(
      buttonVariants({
        variant: "frame",
      }),
      "wc-btn-border-frame border-5 border-solid transition-all duration-200 [border-image-repeat:stretch] [border-image-slice:16_fill]",
      "flex h-10 w-10 items-center justify-center px-0 font-bold no-underline sm:h-12 sm:w-12",
      isActive
        ? "text-amber-200 shadow-[inset_0_0_10px_rgba(0,0,0,0.8)] brightness-110 [text-shadow:0_0_8px_rgba(251,191,36,0.6)]"
        : "text-amber-100/70 hover:text-amber-100 hover:brightness-110",
      disabled && "pointer-events-none cursor-not-allowed opacity-50",
      className
    )}
    tabIndex={disabled ? -1 : undefined}
    {...props}
  />
);
PaginationLink.displayName = "PaginationLink";

const PaginationPrevious = ({
  className,
  ...props
}: ComponentProps<typeof PaginationLink>) => (
  <PaginationLink
    aria-label="Go to previous page"
    className={cn("gap-1 sm:w-auto sm:px-4 sm:pr-5", className)}
    {...props}
  >
    <ChevronLeft className="filter-[drop-shadow(0_0_2px_rgba(245,158,11,0.5))] h-4 w-4 text-amber-500" />
    <span className="hidden sm:block">Previous</span>
  </PaginationLink>
);
PaginationPrevious.displayName = "PaginationPrevious";

const PaginationNext = ({
  className,
  ...props
}: ComponentProps<typeof PaginationLink>) => (
  <PaginationLink
    aria-label="Go to next page"
    className={cn("gap-1 sm:w-auto sm:px-4 sm:pl-5", className)}
    {...props}
  >
    <span className="hidden sm:block">Next</span>
    <ChevronRight className="filter-[drop-shadow(0_0_2px_rgba(245,158,11,0.5))] h-4 w-4 text-amber-500" />
  </PaginationLink>
);
PaginationNext.displayName = "PaginationNext";

const PaginationEllipsis = ({
  className,
  ...props
}: ComponentProps<"span">) => (
  <span
    className={cn(
      "flex h-9 w-10 select-none items-center justify-center sm:w-12",
      className
    )}
    {...props}
  >
    <span
      aria-hidden="true"
      className="font-bold text-amber-500/60 text-xs tracking-[2px] [text-shadow:0_0_4px_rgba(245,158,11,0.3)]"
    >
      ♦ ♦ ♦
    </span>
    <span className="sr-only">More pages</span>
  </span>
);
PaginationEllipsis.displayName = "PaginationEllipsis";

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
};
