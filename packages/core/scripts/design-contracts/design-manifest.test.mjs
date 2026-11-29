import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARTIFACT,
  buildDesignManifest,
  checkDesignManifest,
  compatibilityDiff,
  repoRoot,
} from "../../../../scripts/design-manifest.mjs";
import { checkPilotContracts } from "./check-design-contract.mjs";

const root = repoRoot();

const resolution = (manifest, familyId, property, brand, mode) => {
  const family = manifest.families.find((item) => item.id === familyId);
  const binding = family.bindings.find((item) => item.property === property);
  return binding.resolutions.find((item) => item.brand === brand && item.mode === mode);
};

describe("design manifest", () => {
  it("builds the same bytes twice and keeps the git revision out of the artifact", async () => {
    const first = await buildDesignManifest(root);
    const second = await buildDesignManifest(root);
    expect(second.text).toBe(first.text);
    expect(first.revision).toMatch(/^[0-9a-f]{40}$/);
    expect(first.text).not.toContain(first.revision);
    expect(first.text).toBe(readFileSync(path.join(root, ARTIFACT), "utf8"));
    expect(await checkDesignManifest(root)).toEqual([]);
  }, 30000);

  it("resolves button.height for both brands, inherits button.gap on Watson, and keeps badge radius Watson-only", async () => {
    const { manifest } = await buildDesignManifest(root);
    expect(resolution(manifest, "kamod.button", "height", "kamod", "light")).toMatchObject({
      status: "defined",
      cssValue: "2rem",
      alias: "space.button.height",
      cssName: "--button-height",
    });
    expect(resolution(manifest, "kamod.button", "height", "watson", "light")).toMatchObject({
      status: "defined",
      cssValue: "46px",
      alias: "space.button.height-watson",
      source: "packages/themes/tokens/components/watson.json",
    });
    expect(resolution(manifest, "kamod.button", "gap", "watson", "light")).toMatchObject({
      status: "inherited",
      cssValue: "0.375rem",
      alias: "space.button.gap",
      inheritedFrom: { brand: "kamod", mode: "light", selector: "[data-theme-scope]" },
    });
    expect(
      resolution(manifest, "kamod.button", "hover-background", "kamod", "light"),
    ).toMatchObject({
      status: "defined",
      cssEmitted: false,
      alias: "color.foreground",
      extension: { "com.kamod.color-alpha": 0.9 },
    });
    expect(resolution(manifest, "kamod.badge", "radius", "kamod", "light").status).toBe(
      "notApplicable",
    );
    expect(resolution(manifest, "kamod.badge", "radius", "watson", "dark")).toMatchObject({
      status: "defined",
      cssValue: "4px",
      alias: "measure.control-watson",
    });
    const button = manifest.families.find((family) => family.id === "kamod.button");
    expect(button.variants.find((axis) => axis.name === "size")).toMatchObject({
      source: "api",
      default: "default",
    });
    expect(button.api.specifier).toBe("@kamod-ch/ui/button");
  });

  it("reports an invalid when value and an unknown token path", async () => {
    const contracts = checkPilotContracts(root).map((contract) => structuredClone(contract));
    contracts[0].bindings[0].when.size = "huge";
    await expect(buildDesignManifest(root, contracts)).rejects.toThrow(
      /\/families\/0\/bindings\/0\/when\/size: ungültiger Wert "huge"/,
    );
    const unknown = checkPilotContracts(root).map((contract) => structuredClone(contract));
    unknown[0].bindings[0].token = "button.missing";
    await expect(buildDesignManifest(root, unknown)).rejects.toThrow(
      /\/families\/0\/bindings\/0\/token: unbekannter Tokenpfad button\.missing/,
    );
  });

  it("names removed public ids and variant values in the compatibility diff", async () => {
    const { manifest } = await buildDesignManifest(root);
    const removedVariant = structuredClone(manifest);
    const size = removedVariant.families[0].variants.find((axis) => axis.name === "size");
    size.values = size.values.filter((value) => value !== "lg");
    const variantDiff = compatibilityDiff(manifest, removedVariant);
    expect(variantDiff.removedVariants).toContain("kamod.button.size=lg");
    expect(variantDiff.schemaVersionBumped).toBe(false);

    const removedPart = structuredClone(manifest);
    const action = removedPart.families.find((family) => family.id === "kamod.card");
    action.parts = action.parts.filter((part) => part.id !== "kamod.card.action");
    expect(compatibilityDiff(manifest, removedPart).removedIds).toContain("kamod.card.action");

    removedPart.schemaVersion = manifest.schemaVersion + 1;
    expect(compatibilityDiff(manifest, removedPart).schemaVersionBumped).toBe(true);
  });

  it("does not load the manifest from the public button entry", () => {
    const button = readFileSync(
      path.join(root, "packages/core/src/components/button/Button.tsx"),
      "utf8",
    );
    const buttonIndex = readFileSync(
      path.join(root, "packages/core/src/components/button/index.ts"),
      "utf8",
    );
    const pkg = JSON.parse(readFileSync(path.join(root, "packages/core/package.json"), "utf8"));
    expect(`${button}\n${buttonIndex}`).not.toContain("design-system.manifest");
    expect(pkg.exports["./button"].import).toBe("./dist/components/button/index.js");
    expect(pkg.files).toEqual(["dist"]);
  });
});
