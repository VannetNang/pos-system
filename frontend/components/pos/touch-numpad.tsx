"use client";

import { useEffect, useRef, type RefObject } from "react";
import { Delete } from "lucide-react";
import { cn } from "@/lib/utils";

interface TouchNumpadProps {
  value: string;
  onChange: (next: string) => void;
  onDone: () => void;
  /** False for whole-number currencies (KHR): hides the decimal key. */
  allowDecimal?: boolean;
  /** The input linked to this keypad. Clicks on it do not close the keypad. */
  linkedRef?: RefObject<HTMLElement | null>;
}

const KEY_CLASS =
  "flex min-h-[56px] select-none items-center justify-center rounded-xl bg-[#16385c] text-2xl font-bold tabular-nums text-[#f8f9fa] transition-colors active:bg-[#4cc9f0] active:text-[#0d253f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4cc9f0]";

export function TouchNumpad({
  value,
  onChange,
  onDone,
  allowDecimal = true,
  linkedRef,
}: TouchNumpadProps) {
  const keypadRef = useRef<HTMLDivElement>(null);

  // Close when the user taps outside the keypad and its linked input.
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;

      if (!target) return;
      if (keypadRef.current?.contains(target)) return;
      if (linkedRef?.current?.contains(target)) return;

      onDone();
    }

    document.addEventListener("pointerdown", onPointerDown, true);

    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [linkedRef, onDone]);

  function pressDigit(digit: string) {
    onChange(value + digit);
  }

  function pressDecimal() {
    if (!allowDecimal) return;
    if (value.includes(".")) return;

    onChange(value === "" ? "0." : `${value}.`);
  }

  return (
    <div
      ref={keypadRef}
      role="group"
      aria-label="Touch number pad"
      className="rounded-2xl bg-[#0d253f] p-2.5 shadow-[0_8px_24px_rgba(13,37,63,0.25)]"
      onMouseDown={(event) => event.preventDefault()}
    >
      <div className="grid grid-cols-3 gap-2">
        {["7", "8", "9", "4", "5", "6", "1", "2", "3"].map((digit) => (
          <button
            key={digit}
            type="button"
            onClick={() => pressDigit(digit)}
            className={KEY_CLASS}
          >
            {digit}
          </button>
        ))}

        {allowDecimal ? (
          <button type="button" onClick={pressDecimal} aria-label="Decimal point" className={KEY_CLASS}>
            .
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onChange("")}
            className={cn(KEY_CLASS, "text-lg")}
          >
            Clear
          </button>
        )}

        <button type="button" onClick={() => pressDigit("0")} className={KEY_CLASS}>
          0
        </button>

        <button
          type="button"
          onClick={() => onChange(value.slice(0, -1))}
          aria-label="Backspace"
          className={cn(KEY_CLASS, "bg-[#4cc9f0] text-[#0d253f] active:bg-[#7ad9f5]")}
        >
          <Delete className="size-7" aria-hidden />
        </button>
      </div>

      <div className={cn("mt-2 grid gap-2", allowDecimal ? "grid-cols-2" : "grid-cols-1")}>
        {allowDecimal ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className={cn(KEY_CLASS, "text-lg")}
          >
            Clear
          </button>
        ) : null}
        <button
          type="button"
          onClick={onDone}
          className={cn(KEY_CLASS, "bg-[#4cc9f0] text-lg text-[#0d253f] active:bg-[#7ad9f5]")}
        >
          Done
        </button>
      </div>
    </div>
  );
}
