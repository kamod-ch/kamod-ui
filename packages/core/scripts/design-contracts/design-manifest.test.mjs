import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARTIFACT,
  buildDesignManifest,
  checkDesignManifest,
  compatibilityAgainstBase,
  compatibilityDiff,
  readManifestAtRevision,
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
    expect(resolution(manifest, "kamod.textarea", "height", "kamod", "light")).toMatchObject({
      status: "defined",
      cssValue: "2rem",
      alias: "space.field.height",
      cssName: "--field-height",
    });
    expect(resolution(manifest, "kamod.textarea", "height", "kamod", "dark")).toMatchObject({
      status: "defined",
      cssValue: "2rem",
    });
    expect(resolution(manifest, "kamod.textarea", "height", "watson", "light")).toMatchObject({
      status: "defined",
      cssValue: "50px",
      alias: "space.field.height-watson",
    });
    expect(resolution(manifest, "kamod.textarea", "height", "watson", "dark")).toMatchObject({
      status: "defined",
      cssValue: "50px",
      alias: "space.field.height-watson",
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
    contracts[0].bindings[0].token = "button.missing";

    const error = await buildDesignManifest(root, contracts).then(
      () => null,
      (reason) => reason,
    );
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toMatch(/\/families\/0\/bindings\/0\/when\/size: ungültiger Wert "huge"/);
    expect(error.message).toMatch(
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

  it("compares removed public variants with the manifest at the base revision", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "design-manifest-base-"));
    const clone = mkdtempSync(path.join(tmpdir(), "design-manifest-shallow-"));
    const intro = mkdtempSync(path.join(tmpdir(), "design-manifest-intro-"));
    const git = (cwd, args) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: "manifest-test",
          GIT_AUTHOR_EMAIL: "manifest-test@example.com",
          GIT_COMMITTER_NAME: "manifest-test",
          GIT_COMMITTER_EMAIL: "manifest-test@example.com",
        },
      });
    const writeManifest = (root, manifest) => {
      const file = path.join(root, ARTIFACT);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
    };
    const manifest = (schemaVersion, values) => ({
      schemaVersion,
      families: [
        {
          id: "kamod.button",
          parts: [],
          variants: [{ name: "size", values }],
        },
      ],
    });
    const commit = (root, message) => {
      git(root, ["add", "."]);
      git(root, ["commit", "-m", message]);
      return git(root, ["rev-parse", "HEAD"]).trim();
    };
    try {
      git(dir, ["init", "-b", "main"]);
      writeManifest(dir, manifest(1, ["default", "lg"]));
      const base = commit(dir, "A");
      writeManifest(dir, manifest(1, ["default"]));
      commit(dir, "B");
      const removed = manifest(1, ["default"]);
      expect(compatibilityAgainstBase(dir, removed, base).join("\n")).toMatch(
        /inkompatibel ohne schemaVersion-Erhöhung: Variante kamod\.button\.size=lg/,
      );
      expect(compatibilityAgainstBase(dir, manifest(2, ["default"]), base)).toEqual([]);
      expect(
        compatibilityAgainstBase(dir, removed, "0000000000000000000000000000000000000000"),
      ).toEqual([]);

      const missing = "0123456789abcdef0123456789abcdef01234567";
      const diagnosed = compatibilityAgainstBase(dir, removed, missing).join("\n");
      expect(diagnosed).toMatch(/nicht erreichbar/);
      expect(diagnosed).toContain(missing);
      expect(readManifestAtRevision(dir, missing).absent).toBeUndefined();

      git(dir, ["config", "uploadpack.allowReachableSHA1InWant", "true"]);
      git(clone, ["clone", "--depth", "1", "--no-local", dir, "."]);
      expect(compatibilityAgainstBase(clone, removed, base).join("\n")).toMatch(/nicht erreichbar/);
      git(clone, ["fetch", "--no-tags", "--depth=1", "origin", base]);
      expect(compatibilityAgainstBase(clone, removed, base).join("\n")).toMatch(
        /inkompatibel ohne schemaVersion-Erhöhung: Variante kamod\.button\.size=lg/,
      );

      git(intro, ["init", "-b", "main"]);
      writeFileSync(path.join(intro, "README.md"), "intro\n");
      const introBase = commit(intro, "A");
      writeManifest(intro, manifest(1, ["default", "lg"]));
      commit(intro, "B");
      expect(readManifestAtRevision(intro, introBase)).toMatchObject({ absent: true });
      expect(compatibilityAgainstBase(intro, manifest(1, ["lg"]), introBase)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
      rmSync(clone, { recursive: true, force: true });
      rmSync(intro, { recursive: true, force: true });
    }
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
