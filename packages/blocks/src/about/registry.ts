/**
 * Registered About variants with their preview component and dependency metadata.
 * `id` is the route/import identifier; `title` is the name displayed to readers.
 * `installCommand` is a workspace import path, not a package-manager command.
 */
import { About01Preview } from "./about-01/preview";
import { aboutBlockMetadata } from "./metadata";

const previews = {
  "about-01": About01Preview,
} as const;

export const aboutBlocks = aboutBlockMetadata.map((block) => ({
  ...block,
  component: previews[block.id],
}));
