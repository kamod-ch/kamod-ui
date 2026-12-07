import { cn } from "@kamod-ch/ui";

export type About01Story = {
  id: string;
  heading: string;
  body: string;
};

export type About01Image = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export type About01Props = {
  heading: string;
  intro?: string;
  image?: About01Image;
  stories: readonly About01Story[];
  class?: string;
  id?: string;
};

/** Stacked about section. Callers own the copy and the optional image URL. */
export function About01({ heading, intro, image, stories, class: className, id }: About01Props) {
  const introText = intro?.trim() ? intro : undefined;
  return (
    <section
      id={id || undefined}
      data-slot="block-about-01"
      class={cn("bg-background px-6 py-16 text-foreground sm:py-24", className)}
    >
      <div class="mx-auto flex max-w-6xl flex-col gap-10">
        <div class="max-w-2xl">
          <h2 class="text-4xl font-semibold tracking-tight sm:text-5xl">{heading}</h2>
          {introText ? <p class="mt-4 text-lg text-muted-foreground">{introText}</p> : null}
        </div>
        {image ? (
          <img
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            class="aspect-video w-full rounded-2xl object-cover"
          />
        ) : null}
        {stories.length > 0 ? (
          <div
            data-slot="about-01-stories"
            class={stories.length === 1 ? "max-w-2xl" : "grid gap-10 md:grid-cols-2"}
          >
            {stories.map((story) => (
              <div key={story.id}>
                <h3 class="text-xl font-semibold tracking-tight">{story.heading}</h3>
                <p class="mt-3 text-muted-foreground">{story.body}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
