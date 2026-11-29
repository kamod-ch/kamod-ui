import type { ComponentChildren, HTMLAttributes } from "preact";
import { cn } from "../../lib/utils";

export type ProseProps = HTMLAttributes<HTMLDivElement> & {
  children?: ComponentChildren;
};

export const Prose = ({ class: className, children, ...rest }: ProseProps) => (
  <div
    data-slot="prose"
    class={cn(
      "prose max-w-none text-foreground",
      "[--tw-prose-body:var(--foreground)] [--tw-prose-headings:var(--foreground)] [--tw-prose-lead:var(--muted-foreground)]",
      "[--tw-prose-links:var(--foreground)] [--tw-prose-bold:var(--foreground)] [--tw-prose-counters:var(--muted-foreground)]",
      "[--tw-prose-bullets:var(--border)] [--tw-prose-hr:var(--border)] [--tw-prose-quotes:var(--foreground)]",
      "[--tw-prose-quote-borders:var(--border)] [--tw-prose-captions:var(--muted-foreground)] [--tw-prose-code:var(--foreground)]",
      "[--tw-prose-pre-code:var(--foreground)] [--tw-prose-pre-bg:var(--muted)] [--tw-prose-th-borders:var(--border)] [--tw-prose-td-borders:var(--border)]",
      className,
    )}
    {...rest}
  >
    {children}
  </div>
);
