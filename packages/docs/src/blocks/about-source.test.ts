import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { aboutBlockMetadata } from "../../../blocks/src/about/metadata";
import { getAboutBlockSource } from "./about-source";
import { sourceFromManifest } from "./source-manifest";

describe("about source reader", () => {
  it("returns every file listed in the metadata and refuses anything else", () => {
    const files = aboutBlockMetadata[0].files;
    expect(files.map((file) => file.label)).toEqual(["about-01.tsx", "index.ts"]);
    for (const file of files) {
      const onDisk = readFileSync(
        resolve(import.meta.dirname, "../../../blocks", file.path),
        "utf8",
      );
      expect(getAboutBlockSource(file.label)).toBe(onDisk);
      expect(
        sourceFromManifest(files, file.label, {
          [`../../../blocks/${file.path}`]: onDisk,
        }),
      ).toBe(onDisk);
    }
    const detail = readFileSync(resolve(import.meta.dirname, "BlocksAboutContent.tsx"), "utf8");
    expect(detail).toContain('import("./about-source")');
    expect(detail).not.toMatch(/^import\s+.*about-source/m);
    expect(detail).not.toContain("about/registry");
    const preview = readFileSync(
      resolve(import.meta.dirname, "BlocksAboutPreviewContent.tsx"),
      "utf8",
    );
    expect(preview).not.toContain("about-source");
    expect(preview).toContain("withBasePath");
    expect(() => getAboutBlockSource("preview.tsx")).toThrow(
      /Block source not found: preview\.tsx/,
    );
    expect(() => getAboutBlockSource("assets/team-workspace.svg")).toThrow(/team-workspace/);
  });
});
