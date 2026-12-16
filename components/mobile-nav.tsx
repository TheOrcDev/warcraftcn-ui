"use client";

import Link from "next/link";
import { useState } from "react";
import { DocsSidebar } from "./docs-sidebar";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "./ui/drawer";

export default function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Drawer autoFocus onOpenChange={setOpen} open={open}>
      <DrawerTrigger aria-label="Open navigation" className="min-h-11 min-w-11">
        Menu
      </DrawerTrigger>
      <DrawerContent
        aria-describedby={undefined}
        className="h-[80dvh] px-4 pb-5"
      >
        <DrawerTitle className="sr-only">Site navigation</DrawerTitle>
        <div className="flex items-center justify-between">
          <Link className="py-3" href="/" onClick={() => setOpen(false)}>
            Warcraftcn
          </Link>
          <DrawerClose className="min-h-11">Close</DrawerClose>
        </div>
        <DocsSidebar onNavigate={() => setOpen(false)} />
      </DrawerContent>
    </Drawer>
  );
}
