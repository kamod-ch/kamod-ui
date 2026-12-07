/** Concise About 1 setup. Generic variant guides stay on their own categories. */
import { InfoIcon } from "@kamod-ch/icons/lucide";
import { useMemo } from "preact/hooks";
import { BrandText } from "../../docs/components/brand/BrandText";
import { CodeBlock } from "../../docs/components/CodeBlock";
import { DocsCallout } from "../../docs/components/DocsCallout";
import { PathDisplay } from "../../docs/components/PathDisplay";
import type { BlockOverviewEntry } from "../block-categories";
import { getBlockOverviewDetails } from "../block-overview-details";
import {
  aboutCopyDestinations,
  aboutImageExample,
  aboutReferenceUrl,
  aboutUsageExample,
  aboutWorkspaceImport,
} from "./about-example";
import { BlockDocSection, BlockDocumentation } from "./BlockDocumentation";
import { DependencyCommands } from "./DependencyCommands";

export function AboutGuide({ block }: { block: BlockOverviewEntry }) {
  const sections = useMemo(
    () => [
      {
        id: "about-01-installation",
        label: "Add this block",
        eyebrow: "Getting Started",
        Content: () => <AboutInstallation block={block} />,
      },
    ],
    [block],
  );
  return (
    <BlockDocumentation
      block={block}
      category="about"
      sections={sections}
      contentsId="about-01-contents"
    />
  );
}

function AboutInstallation({ block }: { block: BlockOverviewEntry }) {
  const details = getBlockOverviewDetails("about", block);
  return (
    <BlockDocSection
      id="about-01-installation"
      introduction={
        <p>
          <BrandText>
            Copy About 1 into your Preact project, install the dependencies you are missing, and
            pass your own heading and stories. The section is static.
          </BrandText>
        </p>
      }
    >
      <h3>Copy the files</h3>
      <p>
        Copy these files from the Code tab. The paths are relative to your project root, and the
        examples below assume the importing file is <PathDisplay path="src/App.tsx" />.
      </p>
      <CodeBlock code={aboutCopyDestinations.join("\n")} language="text" />
      <p>
        <PathDisplay path="index.ts" /> imports <PathDisplay path="./about-01" />, the other copied
        file. The preview illustration is not in this list.
      </p>
      <h3>Install the prerequisites</h3>
      <p>
        Preact renders the section. <PathDisplay path="@kamod-ch/ui" /> supplies <code>cn</code>.
        Themes and Signals support the shared Kamod setup when the UI package is present.
      </p>
      <DependencyCommands dependencies={details.dependencies} />
      <h3>Import the local copy</h3>
      <CodeBlock code={aboutUsageExample} language="tsx" />
      <DocsCallout title="Private workspace import" icon={<InfoIcon />}>
        <p>
          <PathDisplay path={aboutWorkspaceImport} /> identifies this block inside the Kamod
          workspace. The blocks package is private. Use the local import above.
        </p>
      </DocsCallout>
      <h3>Props</h3>
      <p>
        <code>heading</code> and <code>stories</code> are required. <code>heading</code> renders as
        an <code>h2</code>. Each story needs <code>id</code>, <code>heading</code> and{" "}
        <code>body</code>, and <code>id</code> is the render key. <code>intro</code>,{" "}
        <code>image</code>, <code>class</code> and <code>id</code> are optional. A blank intro or an
        empty story list omits that region.
      </p>
      <h3>Image</h3>
      <p>
        Pass your own <code>src</code>, <code>alt</code>, <code>width</code> and <code>height</code>
        , or leave <code>image</code> out. An empty <code>alt</code> marks the picture as
        decorative.
      </p>
      <CodeBlock code={aboutImageExample} language="tsx" />
      <h3>Reference</h3>
      <p>
        The layout follows the public description of{" "}
        <a href={aboutReferenceUrl}>About 1 by Shadcnblocks</a>. This page ships an original Preact
        component. The preview illustration stays on the preview route.
      </p>
    </BlockDocSection>
  );
}
