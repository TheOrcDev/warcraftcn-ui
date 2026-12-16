"use client";

import Link from "next/link";
import { useState } from "react";
import { navItems } from "@/config/nav-items";

import { Button } from "./ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "./ui/drawer";

export default function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <Drawer onOpenChange={setOpen} open={open}>
      <DrawerTrigger asChild>
        <Button aria-label="Open navigation" size="icon" variant="ghost">
          ☰
        </Button>
      </DrawerTrigger>
      <DrawerContent aria-describedby={undefined} className="h-3/4">
        <DrawerTitle className="sr-only">Site navigation</DrawerTitle>
        <DrawerHeader className="overflow-y-auto">
          <div className="flex flex-col gap-2">
            {navItems.header.map((item) => (
              <Link
                className="font-extralight text-2xl"
                href={item.href}
                key={item.href}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </div>

          {navItems.navMain.map((navItem) => (
            <div className="flex flex-col gap-2 py-10" key={navItem.title}>
              <h2 className="text-xl">{navItem.title}</h2>
              {navItem.items.map((item) => (
                <Link
                  className="flex items-center gap-5 font-extralight text-muted-foreground text-xl"
                  href={item.url}
                  key={item.title}
                  onClick={() => setOpen(false)}
                >
                  {item.title}
                </Link>
              ))}
            </div>
          ))}
        </DrawerHeader>
      </DrawerContent>
    </Drawer>
  );
}
