import type { TextareaHTMLAttributes } from "preact";
import { tv, type VariantProps } from "tailwind-variants";
import { cn } from "../../lib/utils";

export const textarea = tv({
  base: [
    "border-input/70 bg-background/80 text-foreground ring-offset-background min-h-(--field-height) w-full rounded-[var(--field-radius,var(--radius))] border shadow-xs",
    "px-(--field-padding-inline) py-2 leading-relaxed transition-[color,box-shadow,border-color] outline-none resize-y",
    "placeholder:text-muted-foreground/80",
    "focus-visible:border-outline focus-visible:ring-outline/45 focus-visible:ring-3",
    "file:text-foreground file:border-0 file:bg-transparent file:text-sm file:font-medium",
    "disabled:cursor-not-allowed disabled:opacity-50",
    "aria-invalid:border-error aria-invalid:focus-visible:ring-error/40 aria-invalid:focus-visible:border-error",
    "peer",
  ],
  variants: {
    size: {
      sm: "px-2.5 py-1.5 text-sm",
      md: "text-(length:--field-font-size)",
      lg: "min-h-24 px-4 py-3 text-lg",
    },
  },
  defaultVariants: { size: "md" },
});

export type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "size"> &
  VariantProps<typeof textarea>;

export const Textarea = ({ size, class: className, disabled, ...rest }: TextareaProps) => (
  <textarea
    class={cn(textarea({ size }), className)}
    data-slot="textarea"
    data-disabled={disabled ? "true" : undefined}
    disabled={disabled}
    {...rest}
  />
);
