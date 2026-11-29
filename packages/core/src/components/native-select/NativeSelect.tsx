import type { ComponentChildren, JSX, SelectHTMLAttributes } from "preact";
import { tv, type VariantProps } from "tailwind-variants";
import { cn } from "../../lib/utils";

export const nativeSelectWrapper = tv({
  base: [
    /* min-w-0 + no w-fit: column flex + w-full on <select> must resolve to parent width (w-fit breaks that). */
    "group/native-select relative isolate min-w-0 max-w-full has-[select:disabled]:opacity-50",
  ],
});

export const nativeSelect = tv({
  base: [
    "border-input dark:bg-input/30 text-foreground ring-offset-background min-h-0 min-w-0 w-full rounded-[var(--field-radius,var(--radius))] border bg-transparent shadow-xs",
    "invalid:text-foreground/85",
    "placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground appearance-none bg-none select-none",
    "[&_option]:text-foreground",
    "hover:border-foreground/20 transition-[color,box-shadow,border-color] outline-none",
    "focus-visible:border-outline focus-visible:ring-outline/50 focus-visible:ring-3",
    "disabled:pointer-events-none disabled:cursor-not-allowed",
    "aria-invalid:border-error aria-invalid:focus-visible:ring-error/40 aria-invalid:focus-visible:ring-3",
  ],
  variants: {
    size: {
      sm: "min-h-8 py-1 pe-9 ps-2.5 text-sm leading-5",
      md: "min-h-(--field-height) py-1.5 pe-10 ps-(--field-padding-inline) text-(length:--field-font-size) leading-5",
      lg: "min-h-11 py-2 pe-11 ps-3.5 text-base leading-6",
    },
  },
  defaultVariants: {
    size: "md",
  },
});

export const nativeSelectIcon = tv({
  base: ["text-muted-foreground pointer-events-none absolute top-1/2 -translate-y-1/2"],
  variants: {
    size: {
      sm: "end-2.5 size-3.5",
      md: "end-3 size-4",
      lg: "end-3.5 size-5",
    },
  },
  defaultVariants: {
    size: "md",
  },
});

export type NativeSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> &
  VariantProps<typeof nativeSelect> & {
    icon?: ComponentChildren;
    children?: ComponentChildren;
  };

export const NativeSelect = ({
  class: className,
  size,
  icon,
  children,
  ...rest
}: NativeSelectProps) => (
  <div class={nativeSelectWrapper()} data-size={size} data-slot="native-select-wrapper">
    <select
      class={cn(nativeSelect({ size }), className)}
      data-slot="native-select"
      {...(rest as JSX.IntrinsicElements["select"])}
    >
      {children}
    </select>
    {icon ?? (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        class={nativeSelectIcon({ size })}
        data-slot="native-select-icon"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    )}
  </div>
);
