"use client";

import type * as React from "react";

import { cn } from "@/lib/utils";

import "./styles/textarea.css";

// Let the control size its parent intrinsically. Only the paint follows
// the measured width, so resizing cannot feed back into layout.
function followWidth(frame: HTMLSpanElement | null) {
  const field = frame?.querySelector("textarea");
  if (!(frame && field)) {
    return;
  }
  const observer = new ResizeObserver(([entry]) => {
    frame.style.setProperty(
      "--wc2-field-width",
      `${entry.borderBoxSize[0].inlineSize}px`
    );
  });
  observer.observe(field, { box: "border-box" });
  return () => observer.disconnect();
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  const disabled = props["aria-disabled"];
  return (
    <span
      className="wc2 wc2-frame wc2-textarea"
      data-disabled={disabled === true || disabled === "true" || undefined}
      data-recipe="well"
      data-rule="field"
      data-tile="grain"
      ref={followWidth}
    >
      <span aria-hidden="true" className="wc2-face" />
      <textarea
        className={cn(
          "min-h-24 resize-y disabled:resize-none",
          props.cols ? "field-sizing-fixed" : "field-sizing-content",
          className
        )}
        data-slot="textarea"
        {...props}
      />
    </span>
  );
}

export { Textarea };
