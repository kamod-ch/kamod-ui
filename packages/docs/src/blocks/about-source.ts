/** Raw About sources. Import this module only when Code or Prompt asks for a file. */
import { aboutBlockMetadata } from "../../../blocks/src/about/metadata";
import { sourceFromManifest } from "./source-manifest";

export const aboutSourceFiles = import.meta.glob<string>(
  [
    "../../../blocks/src/about/about-01/about-01.tsx",
    "../../../blocks/src/about/about-01/index.ts",
  ],
  { eager: true, query: "?raw", import: "default" },
);

export function getAboutBlockSource(label: string): string {
  return sourceFromManifest(aboutBlockMetadata[0].files, label, aboutSourceFiles);
}
