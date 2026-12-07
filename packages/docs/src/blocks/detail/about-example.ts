/** Local About 1 integration shared by the setup guide and the assistant prompt. */
import { aboutBlockMetadata } from "../../../../blocks/src/about/metadata";
import { blockSourceDestination } from "../source-manifest";

const block = aboutBlockMetadata[0];

export const aboutReferenceUrl = "https://www.shadcnblocks.com/block/about1";
export const aboutWorkspaceImport = "@kamod-ch/blocks/about/about-01";
export const aboutLocalModule = "./components/blocks/about/about-01";

export const aboutCopyDestinations = block.files.map((file) =>
  blockSourceDestination({ category: "about", id: block.id }, file),
);

export const aboutLocalImport = `import { About01 } from "${aboutLocalModule}";`;

/** Required props only. The preview illustration is not part of this example. */
export const aboutUsageExample = `${aboutLocalImport}

export const StudioAbout = () => (
  <About01
    heading="About the studio"
    stories={[{ id: "practice", heading: "Practice", body: "How the team works." }]}
  />
);
`;

/** Optional image uses a URL the caller owns. */
export const aboutImageExample = `${aboutLocalImport}

export const StudioAboutWithImage = () => (
  <About01
    heading="About the studio"
    image={{
      src: "https://example.com/studio.jpg",
      alt: "The studio workspace",
      width: 1600,
      height: 900,
    }}
    stories={[{ id: "practice", heading: "Practice", body: "How the team works." }]}
  />
);
`;

export const aboutIntegrationText = `Import \`About01\` from \`${aboutLocalModule}\` (relative to \`src/App.tsx\`). That module is the copied \`index.ts\`, which re-exports the component from \`./about-01\`. Copy the files to:

${aboutCopyDestinations.map((path) => `- \`${path}\``).join("\n")}

\`${aboutWorkspaceImport}\` is a private workspace import inside this repository. External projects copy the source and use the local import. Do not install that package path.

\`heading\` and \`stories\` are required. \`intro\`, \`image\`, \`class\` and \`id\` are optional. Omit \`image\`, or pass your own \`src\`, \`alt\`, \`width\` and \`height\`. The preview illustration is not one of the copied files.

\`\`\`tsx
${aboutUsageExample.trim()}
\`\`\`

The layout reference is [About 1 by Shadcnblocks](${aboutReferenceUrl}). Keep this Preact composition and supply your own image URL when you want the wide picture.`;
