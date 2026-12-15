"use client";

import { useState } from "react";
import { Button, PassiveCommand } from "@/components/ui/warcraftcn/button";

export function ButtonExample({ showLink = true }: { showLink?: boolean }) {
  const [armed, setArmed] = useState(false);
  const [orders, setOrders] = useState(0);
  return (
    <div className="not-prose grid gap-6" data-example="button">
      <form
        className="flex flex-wrap items-center gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setOrders((count) => count + 1);
        }}
      >
        <Button type="submit">Campaign</Button>
        <Button disabled>Locked</Button>
        {showLink && (
          <Button asChild className="px-2">
            <a href="#commands">Commands</a>
          </Button>
        )}
        <output>Orders sent · {orders}</output>
      </form>
      <div className="flex flex-wrap items-center gap-4">
        <Button size="sm" type="button" variant="frame">
          Map
        </Button>
        <Button className="max-w-56" size="lg" type="button" variant="frame">
          Return to the campaign selection screen
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-4" id="commands">
        <Button command type="button">
          Move
        </Button>
        <PassiveCommand>Scout</PassiveCommand>
        <Button command disabled>
          Build
        </Button>
        <Button
          aria-pressed={armed}
          command
          onClick={() => setArmed(!armed)}
          type="button"
        >
          Heal
        </Button>
      </div>
    </div>
  );
}
