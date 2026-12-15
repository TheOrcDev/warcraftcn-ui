import type * as React from "react";

import { cn } from "@/lib/utils";

import "./styles/textarea.css";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  const disabled = props["aria-disabled"];
  return (
    <span
      className="wc2 wc2-frame wc2-textarea"
      data-disabled={disabled === true || disabled === "true" || undefined}
      data-recipe="well"
      data-rule="field"
      data-tile="grain"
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
