"use client";

import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/warcraftcn/radio-group";

export default function Example() {
  return (
    <RadioGroup aria-label="Formation" defaultValue="line" name="formation">
      {["Line", "Wedge", "Column"].map((item) => (
        <label
          className="flex min-h-11 items-center gap-3"
          htmlFor={item}
          key={item}
        >
          <RadioGroupItem id={item} value={item.toLowerCase()} />
          {item}
        </label>
      ))}
    </RadioGroup>
  );
}
