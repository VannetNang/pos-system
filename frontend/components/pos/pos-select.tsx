import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Same look as the Order page filters (All Category / Newest). */
export const POS_SELECT_CLASS =
  "h-11 w-full cursor-pointer appearance-none rounded-lg border border-pos-line bg-pos-surface pl-3 pr-9 text-sm font-semibold text-pos-ink outline-none transition-colors hover:border-pos-secondary focus-visible:border-pos-secondary focus-visible:ring-2 focus-visible:ring-pos-secondary/30";

export const POS_DATE_INPUT_CLASS =
  "h-11 w-full cursor-pointer rounded-lg border border-pos-line bg-pos-surface px-3 text-sm font-semibold text-pos-ink outline-none transition-colors hover:border-pos-secondary focus:border-pos-secondary focus:ring-2 focus:ring-pos-secondary/30";

export function PosSelect({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select {...props} className={POS_SELECT_CLASS} />
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-pos-secondary"
        aria-hidden
      />
    </div>
  );
}
