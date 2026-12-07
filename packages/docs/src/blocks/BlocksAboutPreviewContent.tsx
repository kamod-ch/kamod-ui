/** Isolated preview. This module is what loads the About demo. */
import { aboutBlocks } from "../../../blocks/src/about/registry";
import { withBasePath } from "../base-path";

/** Synchronous inside the route, including the first server render. */
export function AboutBlocksPreviewContent({ id }: { id?: string }) {
  const block = aboutBlocks.find((item) => item.id === id);
  if (!block) {
    return (
      <main>
        <p>Block not found.</p>
        <a href={withBasePath("/blocks/about")}>All About Blocks</a>
      </main>
    );
  }
  const Preview = block.component;
  return <Preview />;
}
