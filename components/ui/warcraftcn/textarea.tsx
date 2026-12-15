import type * as React from "react";

import { cn } from "@/lib/utils";

import "./styles/textarea.css";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <span className="wc2 wc2-textarea">
      <span
        className="wc2-frame"
        data-recipe="well"
        data-rule="field"
        data-tile="grain"
      >
        <span aria-hidden="true" className="wc2-face" />
        <textarea
          className={cn(
            "field-sizing-content min-h-24 min-w-0 resize-y disabled:resize-none",
            className
          )}
          data-slot="textarea"
          {...props}
        />
      </span>
    </span>
  );
}

export { Textarea };
