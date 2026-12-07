import { render } from "preact-render-to-string";
import { describe, expect, it, vi } from "vitest";
import { AboutBlocksPreviewContent } from "./BlocksAboutPreviewContent";

vi.mock("../base-path", () => ({
  withBasePath: (path: string) => `/kamod-ui${path}`,
}));

vi.mock("../docs/components/DocsShell", () => {
  throw new Error("Standalone About previews must not load DocsShell");
});

describe("isolated about preview", () => {
  it("renders About 1 on the server without docs navigation or a second showcase", () => {
    const html = render(<AboutBlocksPreviewContent id="about-01" />);
    expect(html).toContain('data-slot="block-about-01"');
    expect(html).toContain("Work that stays close to the people doing it");
    expect(html).not.toContain("blocks-showcase");
    expect(html).not.toContain("site-navigation");
    expect(html).not.toContain("docs-shell");
    expect(html).not.toContain("Block not found.");
  });

  it("keeps the category link on the site base path", () => {
    const html = render(<AboutBlocksPreviewContent id="missing" />);
    expect(html).toContain("Block not found.");
    expect(html).toContain('href="/kamod-ui/blocks/about"');
  });
});
