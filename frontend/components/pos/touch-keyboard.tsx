"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Delete } from "lucide-react";
import { cn } from "@/lib/utils";

interface TouchKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  onDone: () => void;
  /** The input linked to this keyboard. Clicks on it do not close the keyboard. */
  linkedRef?: RefObject<HTMLElement | null>;
}

const LETTER_ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["z", "x", "c", "v", "b", "n", "m"],
];

const NUMBER_ROW = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
const SYMBOL_ROW = ["-", "_", "@", ".", "#", "$", "%", "&", "*", "/"];

const KEY_CLASS =
  "flex min-h-[52px] min-w-9 flex-1 select-none items-center justify-center rounded-xl bg-[#16385c] px-2 text-xl font-semibold uppercase text-[#f8f9fa] transition-colors active:bg-[#4cc9f0] active:text-[#0d253f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4cc9f0] sm:min-h-[56px]";

export function TouchKeyboard({ value, onChange, onDone, linkedRef }: TouchKeyboardProps) {
  const [mode, setMode] = useState<"abc" | "123">("abc");
  const keyboardRef = useRef<HTMLDivElement>(null);

  // Close when the user taps outside the keyboard and its linked input.
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;

      if (!target) return;
      if (keyboardRef.current?.contains(target)) return;
      if (linkedRef?.current?.contains(target)) return;

      onDone();
    }

    document.addEventListener("pointerdown", onPointerDown, true);

    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [linkedRef, onDone]);

  function press(key: string) {
    onChange(value + key);
  }

  return (
    <div
      ref={keyboardRef}
      role="group"
      aria-label="On-screen keyboard"
      className="pos-scroll fixed inset-x-0 bottom-0 z-40 max-h-[80dvh] overflow-y-auto rounded-t-2xl border-t-2 border-[#4cc9f0] bg-[#0d253f] px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(13,37,63,0.35)] sm:px-4"
      onMouseDown={(event) => event.preventDefault()}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-2">
        {mode === "abc" ? (
          <>
            {LETTER_ROWS.map((row, index) => (
              <div
                key={index}
                className={cn(
                  "flex gap-2",
                  index === 1 && "px-[4%]",
                  index === 2 && "px-[2%]",
                )}
              >
                {row.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => press(key)}
                    className={KEY_CLASS}
                  >
                    {key}
                  </button>
                ))}

                {index === 2 ? (
                  <button
                    type="button"
                    onClick={() => onChange(value.slice(0, -1))}
                    aria-label="Backspace"
                    className={cn(
                      KEY_CLASS,
                      "max-w-24 flex-[1.5] bg-[#4cc9f0] text-[#0d253f] active:bg-[#7ad9f5]",
                    )}
                  >
                    <Delete className="size-6" aria-hidden />
                  </button>
                ) : null}
              </div>
            ))}
          </>
        ) : (
          <>
            <div className="flex gap-2">
              {NUMBER_ROW.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => press(key)}
                  className={KEY_CLASS}
                >
                  {key}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              {SYMBOL_ROW.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => press(key)}
                  className={KEY_CLASS}
                >
                  {key}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onChange(value.slice(0, -1))}
                aria-label="Backspace"
                className={cn(
                  KEY_CLASS,
                  "max-w-24 flex-[1.5] bg-[#4cc9f0] text-[#0d253f] active:bg-[#7ad9f5]",
                )}
              >
                <Delete className="size-6" aria-hidden />
              </button>
            </div>
          </>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode((current) => (current === "abc" ? "123" : "abc"))}
            aria-label={mode === "abc" ? "Show numbers and symbols" : "Show letters"}
            className={cn(KEY_CLASS, "max-w-28 flex-[1.4] text-base")}
          >
            {mode === "abc" ? "123" : "ABC"}
          </button>
          <button
            type="button"
            onClick={() => press(" ")}
            aria-label="Space"
            className={cn(KEY_CLASS, "flex-[4]")}
          >
            <span className="h-1 w-16 rounded-full bg-current" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onChange("")}
            className={cn(KEY_CLASS, "max-w-28 flex-[1.4] text-base")}
          >
            Clear
          </button>
          <button
            type="button"
            onClick={onDone}
            className={cn(
              KEY_CLASS,
              "max-w-28 flex-[1.4] bg-[#4cc9f0] text-base font-bold text-[#0d253f] active:bg-[#7ad9f5]",
            )}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
