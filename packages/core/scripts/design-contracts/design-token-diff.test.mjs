import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  checkTokens,
  generateOutputs,
  withOutputFiles,
  withTokenFiles,
} from "../../../../packages/themes/scripts/tokens/build-tokens.mjs";
import {
  buildDesignManifest,
  checkDesignManifest,
  repoRoot,
  withArtifactText,
  withCssText,
} from "../../../../scripts/design-manifest.mjs";
import { buildFigmaVariables } from "../../../../scripts/figma-adapter.mjs";
import { buildPenpotTokens } from "../../../../scripts/penpot-adapter.mjs";
import {
  applyTokenPatchToDocument,
  diffTokenViews,
  figmaToToolEntries,
  penpotToToolEntries,
  readTokenSnapshot,
} from "../../../../scripts/token-diff.mjs";

const root = repoRoot();
const snapshot = readTokenSnapshot(root);

const clone = (entries) => structuredClone(entries);

const heightUsers = (entries, literal) =>
  entries.map((entry) =>
    entry.leafPath === "space.button.height-watson" ? { ...entry, literal } : entry,
  );

const emptyDiff = (tool) => {
  const diff = diffTokenViews({
    base: snapshot.entries,
    repo: snapshot.entries,
    tool,
    complete: true,
  });
  expect(diff.proposals).toEqual([]);
  expect(diff.conflicts).toEqual([]);
  expect(diff.lossy).toEqual([]);
  expect(diff.unknown).toEqual([]);
  expect(diff.removed).toEqual([]);
  expect(diff.review).toEqual([]);
  expect(diff.patches).toEqual([]);
};

describe("token diff", () => {
  it("reimports the Penpot and Figma exports without a diff", () => {
    emptyDiff(penpotToToolEntries(buildPenpotTokens(root)));
    const figma = figmaToToolEntries(buildFigmaVariables(root));
    expect(figma.errors).toEqual([]);
    emptyDiff(figma.entries);
    const literal = (path, brand, mode) =>
      figma.entries.find(
        (entry) => entry.path === path && entry.brand === brand && entry.mode === mode,
      ).literal;
    expect(literal("card.footer-background", "watson", "light")).toBe("transparent");
    expect(literal("color.white", "kamod", "light")).toBe("#ffffff");
    expect(literal("button.hover-background", "kamod", "light")).toContain("/ 90%");
    const penpot = buildPenpotTokens(root);
    const stripped = {
      ...penpot,
      trace: penpot.trace.map((item) =>
        item.path === "button.hover-background" && item["com.kamod.color-alpha"] === 0.9
          ? { ...item, "com.kamod.color-alpha": null }
          : item,
      ),
    };
    const lossy = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool: penpotToToolEntries(stripped),
      complete: true,
    });
    expect(lossy.lossy).toContainEqual(
      expect.objectContaining({ path: "button.hover-background", brand: "kamod", before: 0.9 }),
    );
    expect(lossy.patches).toEqual([]);
  });

  it("anchors the repo snapshot and reports no diff for an unchanged export", () => {
    expect(snapshot.revision).toMatch(/^[0-9a-f]{40}$/);
    expect(snapshot.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(readTokenSnapshot(root).contentHash).toBe(snapshot.contentHash);
    const same = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool: snapshot.entries,
      complete: true,
    });
    expect(same.proposals).toEqual([]);
    expect(same.conflicts).toEqual([]);
    expect(same.lossy).toEqual([]);
    expect(same.unknown).toEqual([]);
    expect(same.removed).toEqual([]);
    expect(same.review).toEqual([]);
    expect(same.patches).toEqual([]);
    const gap = snapshot.entries.find(
      (entry) => entry.path === "button.gap" && entry.brand === "watson" && entry.mode === "light",
    );
    expect(gap.status).toBe("inherited");
    expect(gap.literal).toBe("0.375rem");
  });

  it("uses the Watson tool value when the sidecar still says 46px", () => {
    const payload = buildFigmaVariables(root);
    for (const modeName of ["kamod/light", "kamod/dark", "watson/light", "watson/dark"]) {
      const variable = payload.variables.find((item) => item.name === "space/button/height-watson");
      variable.valuesByMode[modeName] = "48px";
      const row = payload.variableModeValues.find(
        (item) => item.variableName === "space/button/height-watson" && item.modeName === modeName,
      );
      row.value = "48px";
      payload.sidecar[`${modeName}/space.button.height-watson`].visible = "46px";
    }
    for (const modeName of ["watson/light", "watson/dark"]) {
      payload.sidecar[`${modeName}/button.height`].visible = "46px";
    }
    payload.sidecar["watson/light/button.removed"] = {
      alias: null,
      visible: "12px",
      unit: "px",
      "com.kamod.color-alpha": null,
    };
    const normalized = figmaToToolEntries(payload);
    expect(normalized.errors).toEqual([]);
    expect(normalized.entries.some((entry) => entry.path === "button.removed")).toBe(false);
    for (const mode of ["light", "dark"]) {
      const leaf = normalized.entries.find(
        (entry) =>
          entry.path === "space.button.height-watson" &&
          entry.brand === "watson" &&
          entry.mode === mode,
      );
      const button = normalized.entries.find(
        (entry) =>
          entry.path === "button.height" && entry.brand === "watson" && entry.mode === mode,
      );
      expect(leaf.literal).toBe("48px");
      expect(button.literal).toBe("48px");
      expect(button.alias).toBe("space.button.height-watson");
    }
    const diff = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool: normalized.entries,
      complete: true,
    });
    expect(diff.patches).toHaveLength(1);
    expect(diff.patches[0].pointer).toEqual(["space", "button", "height-watson"]);
    expect(diff.patches[0].after).toEqual({ value: 48, unit: "px" });
    const buttonAffects = diff.patches[0].affects.filter((item) => item.path === "button.height");
    expect(buttonAffects.map((item) => item.mode).sort()).toEqual(["dark", "light"]);

    const conflicted = buildFigmaVariables(root);
    const light = conflicted.variableModeValues.find(
      (item) =>
        item.variableName === "space/button/height-watson" && item.modeName === "watson/light",
    );
    light.value = "48px";
    conflicted.variables.find((item) => item.name === "space/button/height-watson").valuesByMode[
      "watson/light"
    ] = "47px";
    const conflict = figmaToToolEntries(conflicted);
    expect(conflict.errors.join("\n")).toMatch(
      /watson\/light\/space\.button\.height-watson: variableModeValues und valuesByMode widersprechen sich/,
    );
    expect(
      conflict.entries.some(
        (entry) =>
          entry.path === "space.button.height-watson" &&
          entry.brand === "watson" &&
          entry.mode === "light",
      ),
    ).toBe(false);
  });

  it("patches a Watson height change without touching the Kamod button height", () => {
    const tool = heightUsers(clone(snapshot.entries), "48px");
    const diff = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool,
      complete: true,
    });
    const kamodButton = diff.proposals.filter(
      (proposal) => proposal.path === "button.height" && proposal.brand === "kamod",
    );
    expect(kamodButton).toEqual([]);
    expect(diff.removed).toEqual([]);
    expect(diff.patches).toHaveLength(1);
    const patch = diff.patches[0];
    expect(patch.file).toBe("packages/themes/tokens/primitives/dimension.json");
    expect(patch.pointer).toEqual(["space", "button", "height-watson"]);
    expect(patch.before).toEqual({ value: 46, unit: "px" });
    expect(patch.after).toEqual({ value: 48, unit: "px" });
    const buttonAffects = patch.affects.filter((item) => item.path === "button.height");
    expect(buttonAffects.map((item) => item.brand)).toEqual(["watson", "watson"]);
    expect(buttonAffects.map((item) => item.mode).sort()).toEqual(["dark", "light"]);
    expect(
      diff.proposals.find(
        (proposal) => proposal.path === "button.height" && proposal.mode === "light",
      ).affectedAliases,
    ).toContain("space.button.height-watson");
  });

  it("patches a numeric zero and judges removals against the export base", () => {
    const defined = (tokenPath, literal, leafValue) => ({
      path: tokenPath,
      brand: "kamod",
      mode: "light",
      status: "defined",
      alias: null,
      literal,
      alpha: null,
      source: "packages/themes/tokens/primitives/number.json",
      inheritedFrom: null,
      leafPath: tokenPath,
      leafFile: "packages/themes/tokens/primitives/number.json",
      leafValue,
    });
    const level = defined("opacity.level", "1", 1);
    const zero = diffTokenViews({
      base: [level],
      repo: [level],
      tool: [defined("opacity.level", "0", 1)],
    });
    expect(zero.patches).toEqual([
      {
        file: "packages/themes/tokens/primitives/number.json",
        pointer: ["opacity", "level"],
        before: 1,
        after: 0,
        affects: [{ path: "opacity.level", brand: "kamod", mode: "light", alias: null }],
        source: "packages/themes/tokens/primitives/number.json",
      },
    ]);
    const document = { opacity: { level: { $type: "number", $value: 1 } } };
    applyTokenPatchToDocument(document, zero.patches[0]);
    expect(document.opacity.level.$value).toBe(0);
    for (const literal of ["", "-", ".", "px"]) {
      const invalid = diffTokenViews({
        base: [level],
        repo: [level],
        tool: [defined("opacity.level", literal, 1)],
      });
      expect(invalid.patches).toEqual([]);
    }
    const gap = defined("space.gap", "1px", { value: 1, unit: "px" });
    const zeroGap = diffTokenViews({
      base: [gap],
      repo: [gap],
      tool: [{ ...gap, literal: "0px" }],
    });
    expect(zeroGap.patches[0].after).toEqual({ value: 0, unit: "px" });
    const blankGap = diffTokenViews({
      base: [gap],
      repo: [gap],
      tool: [{ ...gap, literal: "px" }],
    });
    expect(blankGap.patches).toEqual([]);

    const kept = defined("button.kept", "4px", { value: 4, unit: "px" });
    const added = defined("button.added", "12px", { value: 12, unit: "px" });
    const introduced = diffTokenViews({
      base: [kept],
      repo: [kept, added],
      tool: [kept],
      complete: true,
    });
    expect(introduced).toMatchObject({
      proposals: [],
      conflicts: [],
      lossy: [],
      unknown: [],
      removed: [],
      review: [],
      patches: [],
    });
    expect(introduced.removed.some((entry) => entry.path === "button.added")).toBe(false);

    const present = defined("button.present", "8px", { value: 8, unit: "px" });
    const deleted = diffTokenViews({
      base: [present],
      repo: [present],
      tool: [],
      complete: true,
    });
    expect(deleted.removed).toEqual([
      {
        path: "button.present",
        brand: "kamod",
        mode: "light",
        alias: null,
        source: present.source,
      },
    ]);
    expect(deleted.patches).toEqual([]);

    const partial = diffTokenViews({
      base: [present],
      repo: [present],
      tool: [],
    });
    expect(partial.removed).toEqual([]);

    const parallel = diffTokenViews({
      base: [present],
      repo: [{ ...present, literal: "9px" }],
      tool: [],
      complete: true,
    });
    expect(parallel.removed).toEqual([]);
    expect(parallel.patches).toEqual([]);
    expect(parallel.review).toEqual([
      {
        kind: "removed-conflict",
        path: "button.present",
        brand: "kamod",
        mode: "light",
        base: "8px",
        repo: "9px",
        alias: null,
        source: present.source,
      },
    ]);
  });

  it("holds a partial mode change because the Watson height alias is shared", () => {
    const tool = clone(snapshot.entries).map((entry) =>
      entry.leafPath === "space.button.height-watson" && entry.mode === "light"
        ? { ...entry, literal: "48px" }
        : entry,
    );
    const diff = diffTokenViews({ base: snapshot.entries, repo: snapshot.entries, tool });
    expect(diff.patches).toEqual([]);
    expect(diff.review).toContainEqual(
      expect.objectContaining({ kind: "shared-leaf", path: "space.button.height-watson" }),
    );
  });

  it("keeps conflicts, lost alpha, unknown ids, aliases, and inherited values in review", () => {
    const current = snapshot.entries.find(
      (entry) =>
        entry.path === "button.height" && entry.brand === "watson" && entry.mode === "light",
    );
    const baseEntry = { ...current, literal: "46px" };
    const conflict = diffTokenViews({
      base: [{ ...baseEntry }],
      repo: [{ ...current, literal: "47px" }],
      tool: [{ ...current, literal: "48px" }],
    });
    expect(conflict.conflicts).toHaveLength(1);
    expect(conflict.patches).toEqual([]);

    const agreed = diffTokenViews({
      base: [{ ...baseEntry }],
      repo: [{ ...current, literal: "48px" }],
      tool: [{ ...current, literal: "48px" }],
    });
    expect(agreed.conflicts).toEqual([]);
    expect(agreed.review).toContainEqual(
      expect.objectContaining({ kind: "agreed", after: "48px" }),
    );
    expect(agreed.patches).toEqual([]);

    const alpha = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool: clone(snapshot.entries).map((entry) =>
        entry.path === "button.hover-background" && entry.brand === "kamod"
          ? { ...entry, alpha: null }
          : entry,
      ),
    });
    expect(alpha.lossy).toContainEqual(
      expect.objectContaining({
        path: "button.hover-background",
        extension: "com.kamod.color-alpha",
        before: 0.9,
        after: null,
      }),
    );
    expect(alpha.patches).toEqual([]);

    const inherited = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool: clone(snapshot.entries).map((entry) =>
        entry.path === "button.gap" && entry.brand === "watson"
          ? { ...entry, literal: "99px" }
          : entry,
      ),
    });
    expect(inherited.review).toContainEqual(
      expect.objectContaining({ kind: "inherited-override", path: "button.gap", brand: "watson" }),
    );
    expect(inherited.patches).toEqual([]);

    const unknown = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool: [
        ...snapshot.entries,
        {
          path: "button.missing",
          brand: "watson",
          mode: "light",
          literal: "1px",
          alias: null,
          alpha: null,
        },
      ],
    });
    expect(unknown.unknown).toContainEqual(expect.objectContaining({ path: "button.missing" }));

    const dropped = snapshot.entries.filter(
      (entry) =>
        !(entry.path === "button.height" && entry.brand === "watson" && entry.mode === "light"),
    );
    const removed = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool: dropped,
      complete: true,
    });
    expect(removed.removed).toContainEqual(
      expect.objectContaining({
        path: "button.height",
        brand: "watson",
        mode: "light",
        alias: "space.button.height-watson",
      }),
    );
    expect(removed.removed.some((entry) => entry.path === "button.gap")).toBe(false);
    expect(removed.patches).toEqual([]);

    const flat = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool: clone(snapshot.entries).map((entry) =>
        entry.path === "button.height" && entry.brand === "watson"
          ? { ...entry, alias: null }
          : entry,
      ),
    });
    expect(flat.review).toContainEqual(
      expect.objectContaining({
        kind: "alias-preserved",
        path: "button.height",
        before: "space.button.height-watson",
      }),
    );
    expect(flat.patches).toEqual([]);

    const renamed = diffTokenViews({
      base: [current],
      repo: [current],
      tool: [{ ...current, alias: "space.button.height-same" }],
    });
    expect(renamed.review).toContainEqual(
      expect.objectContaining({
        kind: "alias",
        before: "space.button.height-watson",
        after: "space.button.height-same",
        literal: "46px",
      }),
    );
    expect(renamed.patches).toEqual([]);
  });

  it("applies the Watson height patch and the token and manifest builds agree", async () => {
    const tool = heightUsers(clone(snapshot.entries), "48px");
    const { patches } = diffTokenViews({
      base: snapshot.entries,
      repo: snapshot.entries,
      tool,
    });
    const patch = patches[0];
    const dimension = structuredClone(
      JSON.parse(
        readFileSync(path.join(root, "packages/themes/tokens/primitives/dimension.json"), "utf8"),
      ),
    );
    applyTokenPatchToDocument(dimension, patch);
    expect(dimension.space.button.height.$value).toEqual({ value: 2, unit: "rem" });
    const themesRoot = path.join(root, "packages/themes");
    await withTokenFiles(new Map([["primitives/dimension.json", dimension]]), async () => {
      const outputs = await generateOutputs();
      const watson = outputs.find((output) => output.file === "src/generated/watson.css").contents;
      const light = outputs.find(
        (output) => output.file === "src/generated/default-light.css",
      ).contents;
      expect(watson).toContain("--button-height: 48px");
      expect(watson).not.toContain("--button-height: 46px");
      expect(light).toContain("--button-height: 2rem");
      const css = new Map(
        outputs.map((output) => [path.join(themesRoot, output.file), output.contents]),
      );
      const written = new Map(outputs.map((output) => [output.file, output.contents]));
      expect(await withOutputFiles(written, () => checkTokens())).toEqual([]);
      const built = await withCssText(css, () => buildDesignManifest(root));
      const again = await withCssText(css, () => buildDesignManifest(root));
      expect(again.text).toBe(built.text);
      expect(
        await withCssText(css, () => withArtifactText(built.text, () => checkDesignManifest(root))),
      ).toEqual([]);
      const button = built.manifest.families.find((family) => family.id === "kamod.button");
      const height = button.bindings.find((binding) => binding.token === "button.height");
      const value = (brand) =>
        height.resolutions.find((item) => item.brand === brand && item.mode === "light").cssValue;
      expect(value("kamod")).toBe("2rem");
      expect(value("watson")).toBe("48px");
    });
  }, 60000);
});
