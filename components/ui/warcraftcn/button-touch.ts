"use client";

import { Slot } from "radix-ui";
import {
  cloneElement,
  createElement,
  type ReactElement,
  useState,
} from "react";

// Keep the action's touch state local. Slot composes the caller's handlers
// without interfering with scrolling, links or the native click.
export function TouchAction({
  children,
  disabled,
}: {
  disabled: boolean;
  children: ReactElement<{ "data-feedback"?: string }>;
}) {
  const [held, setHeld] = useState(false);
  const release = () => setHeld(false);
  return createElement(
    Slot.Root,
    {
      onTouchStart: () => setHeld(!disabled),
      onTouchEnd: release,
      onTouchCancel: release,
      onPointerCancel: release,
    },
    held && !disabled
      ? cloneElement(children, { "data-feedback": "press" })
      : children
  );
}
