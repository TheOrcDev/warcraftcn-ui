import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

import "@/components/ui/warcraftcn/styles/warcraft.css";

const avatarVariants = cva("fantasy relative", {
  variants: {
    faction: {
      default: "wc-avatar-default",
      orc: "wc-avatar-orc",
      elf: "wc-avatar-elf",
      human: "wc-avatar-human",
      undead: "wc-avatar-undead",
    },
    size: {
      sm: "h-16 w-16 sm:h-20 sm:w-20 md:h-24 md:w-24 lg:h-32 lg:w-32 xl:h-36 xl:w-36",
      md: "h-24 w-24 sm:h-32 sm:w-32 md:h-40 md:w-40 lg:h-48 lg:w-48 xl:h-56 xl:w-56",
      lg: "h-40 w-40 sm:h-56 sm:w-56 md:h-72 md:w-72 lg:h-96 lg:w-96 xl:h-[30rem] xl:w-[30rem]",
    },
  },
  defaultVariants: {
    faction: "default",
    size: "md",
  },
});

export interface AvatarProps
  extends Omit<React.ComponentProps<"div">, "children">,
    VariantProps<typeof avatarVariants> {
  alt?: string; // Alt text
  faction?: "default" | "orc" | "elf" | "human" | "undead";
  fallback?: React.ReactNode; // Fallback if no image
  size?: "sm" | "md" | "lg";
  src?: string; // Avatar image URL
}

export const Avatar: React.FC<AvatarProps> = ({
  className,
  src,
  alt = "",
  fallback,
  faction = "default",
  size = "md",
  ...props
}) => {
  const frameClasses = avatarVariants({ faction, size });

  let avatarContent: React.ReactNode = null;
  if (src) {
    avatarContent = (
      // biome-ignore lint/performance/noImgElement: distributed UI component accepts arbitrary image URLs without Next.js image config
      // biome-ignore lint/correctness/useImageSize: fills parent aspect-square container via h-full w-full
      <img
        alt={alt}
        className="mt-0 mb-0 h-full w-full object-cover"
        draggable={false}
        src={src}
      />
    );
  } else if (fallback) {
    avatarContent = (
      <div className="flex h-full w-full select-none items-center justify-center text-2xl">
        {fallback}
      </div>
    );
  }

  return (
    <div className={cn(frameClasses, className)} {...props}>
      <div className="absolute inset-[20%] overflow-hidden">
        {avatarContent}
      </div>

      <div className="wc-avatar-frame pointer-events-none absolute inset-0 scale-[1.05]" />
    </div>
  );
};

export { avatarVariants };
