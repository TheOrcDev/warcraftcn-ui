import type * as React from "react";

import { cn } from "@/lib/utils";

import "./styles/card.css";

const V2_RACES = new Set(["human", "night-elf", "elf", "orc", "undead"]);

function Card({
  art: requested,
  faction,
  children,
  className,
  tile = "stone",
  ...props
}: React.ComponentProps<"div"> & {
  tile?: "stone" | "paper";
  art?: "v2";
  faction?: string;
  "data-wc2-race"?: string;
}) {
  const race = props["data-wc2-race"] ?? faction;
  const art = V2_RACES.has(race ?? "human") ? requested : undefined;
  return (
    <div
      className={cn("wc2 wc2-frame wc2-card group/card", className)}
      data-art={art}
      data-class={art ? "surface" : undefined}
      data-material={art ? tile : undefined}
      data-recipe="keep"
      data-rule="surface"
      data-slot="card"
      data-tile={tile}
      data-wc2-race={race}
      {...props}
    >
      <span aria-hidden="true" className="wc2-face" />
      {art && (
        <>
          <span aria-hidden="true" className="wc2-rails">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span aria-hidden="true" className="wc2-orn">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span aria-hidden="true" className="wc2-straps" />
        </>
      )}
      {children}
    </div>
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "group/card-header @container/card-header grid auto-rows-min items-start gap-1 has-data-[slot=card-action]:grid-cols-[minmax(0,1fr)_auto]",
        className
      )}
      data-slot="card-header"
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("wc2-card-title", className)}
      data-slot="card-title"
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("wc2-card-description", className)}
      data-slot="card-description"
      {...props}
    />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      data-slot="card-action"
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("min-w-0", className)}
      data-slot="card-content"
      {...props}
    />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-3", className)}
      data-slot="card-footer"
      {...props}
    />
  );
}

export {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
};
