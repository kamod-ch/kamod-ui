import type { HTMLAttributes } from "preact";
import { tv } from "tailwind-variants";
import { cn } from "../../lib/utils";

export const skeleton = tv({
  base: "rounded-md",
  variants: {
    variant: {
      pulse: "animate-pulse bg-muted/80",
      shimmer:
        "animate-pulse bg-[linear-gradient(110deg,color-mix(in_oklab,var(--muted)_68%,transparent),color-mix(in_oklab,var(--muted)_90%,transparent),color-mix(in_oklab,var(--muted)_68%,transparent))] bg-[length:220%_100%]",
      glass:
        "animate-pulse border border-border/40 bg-[linear-gradient(140deg,color-mix(in_oklab,var(--muted)_34%,transparent),color-mix(in_oklab,var(--background)_78%,transparent),color-mix(in_oklab,var(--muted)_28%,transparent))] backdrop-blur-[1px]",
    },
  },
  defaultVariants: {
    variant: "pulse",
  },
});

type SkeletonVariants = Parameters<typeof skeleton>[0];
type SkeletonVariant = NonNullable<SkeletonVariants>["variant"];

export type SkeletonProps = HTMLAttributes<HTMLDivElement> & {
  variant?: SkeletonVariant;
};

export const Skeleton = ({ class: className, variant, ...rest }: SkeletonProps) => (
  <div class={cn(skeleton({ variant }), className)} data-slot="skeleton" {...rest} />
);
