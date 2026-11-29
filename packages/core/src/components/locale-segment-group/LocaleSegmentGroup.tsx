import type { HTMLAttributes } from "preact";
import { cn } from "../../lib/utils";

export type LocaleSegmentOption = { value: string; label: string };

const defaultOptions: LocaleSegmentOption[] = [
  { value: "de", label: "DE" },
  { value: "en", label: "EN" },
];

const btnBase = "rounded px-2 py-1 text-[13px] font-medium transition-colors";

const btnActive = "bg-foreground text-background";

const btnInactive = "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground";

export type LocaleSegmentGroupProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "class" | "role" | "value"
> & {
  value: string;
  onValueChange: (next: string) => void;
  options?: LocaleSegmentOption[];
  class?: string;
};

export const LocaleSegmentGroup = ({
  value,
  onValueChange,
  options = defaultOptions,
  class: className,
  "aria-label": ariaLabel = "Language",
  ...rest
}: LocaleSegmentGroupProps) => {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-slot="locale-segment-group"
      class={cn("flex items-center gap-0.5", className)}
      {...rest}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            data-state={selected ? "on" : "off"}
            aria-pressed={selected}
            class={cn(btnBase, selected ? btnActive : btnInactive)}
            onClick={() => {
              if (selected) return;
              onValueChange(opt.value);
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
