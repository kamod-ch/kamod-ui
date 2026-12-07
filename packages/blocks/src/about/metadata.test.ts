import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { aboutBlockMetadata } from "./metadata";

describe("about metadata", () => {
  it("stays free of component imports and lists only the copyable source files", () => {
    const source = readFileSync(resolve(import.meta.dirname, "metadata.ts"), "utf8");
    expect(source).not.toMatch(/^import /m);
    expect(aboutBlockMetadata.map((block) => block.id)).toEqual(["about-01"]);
    expect(aboutBlockMetadata[0]?.files.map((file) => file.label)).toEqual([
      "about-01.tsx",
      "index.ts",
    ]);
    expect(aboutBlockMetadata[0]?.dependencies).toEqual(["@kamod-ch/ui", "preact"]);
    for (const file of aboutBlockMetadata[0]?.files ?? []) {
      const copied = readFileSync(resolve(import.meta.dirname, "..", "..", file.path), "utf8");
      expect(copied).not.toMatch(/from ["'][^"']*(?:preview|team-workspace)/);
      expect(copied).not.toContain("Fieldnote");
    }
  });
});
