/** Component-free About registry data. Source labels match files the docs reader can return. */
export const aboutBlockMetadata = [
  {
    id: "about-01",
    title: "About 1",
    description:
      "A stacked about section with a short introduction, an optional wide image, and story columns.",
    category: "about",
    files: [
      {
        label: "about-01.tsx",
        path: "src/about/about-01/about-01.tsx",
      },
      {
        label: "index.ts",
        path: "src/about/about-01/index.ts",
      },
    ],
    dependencies: ["@kamod-ch/ui", "preact"],
    uiComponents: [],
    tags: ["about", "story", "static"],
    preview: { height: 720 },
    props: [
      {
        name: "heading",
        type: "string",
        description: "Section heading, rendered as an h2 so the page can keep its own h1.",
      },
      {
        name: "intro",
        type: "string",
        description: "Optional supporting paragraph. A blank value omits the paragraph.",
      },
      {
        name: "image",
        type: "About01Image",
        description:
          "Optional wide image. alt may be an empty string when the image is decorative.",
      },
      {
        name: "stories",
        type: "readonly About01Story[]",
        description: "Titled story columns, keyed by id. An empty list omits the story region.",
      },
      {
        name: "class",
        type: "string",
        description: "Optional classes merged onto the root section.",
      },
      {
        name: "id",
        type: "string",
        description: "Optional root id. The block does not generate element ids of its own.",
      },
    ],
    usage:
      'import { About01 } from "@kamod-ch/blocks/about/about-01";\n\nexport const Example = () => (\n  <About01 heading="About the studio" stories={[]} />\n);',
    installCommand: "@kamod-ch/blocks/about/about-01",
    sourceUrl: "https://www.shadcnblocks.com/block/about1",
  },
] as const;
