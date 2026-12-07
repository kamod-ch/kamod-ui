/** About detail. Source text and the preview component stay on their own modules. */
import { BlockDetailHeader } from "./BlockDetailHeader";
import { BlockDetailPage } from "./BlockDetailPage";
import { BlockShowcase } from "./BlockShowcase";
import { blockCategories } from "./block-categories";
import { AboutGuide } from "./detail/AboutGuide";
import { sourceFromManifest } from "./source-manifest";

export function BlocksAboutDetailContent({ blockId }: { blockId?: string }) {
  const entry = blockCategories.about.blocks.find((block) => block.id === blockId);
  if (!entry) {
    return (
      <BlockDetailPage category="about">
        <p>Block not found.</p>
      </BlockDetailPage>
    );
  }
  return (
    <BlockDetailPage category="about" header={<BlockDetailHeader category="about" block={entry} />}>
      <BlockShowcase
        block={{
          ...entry,
          category: "about",
          files: entry.files,
          preview: entry.preview ?? { height: 720 },
        }}
        loadSource={async (file) =>
          sourceFromManifest(entry.files, file, (await import("./about-source")).aboutSourceFiles)
        }
      />
      <AboutGuide block={entry} />
    </BlockDetailPage>
  );
}
