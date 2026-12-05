import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderInstance } from "../../../../scripts/design-instance.mjs";
import { ARTIFACT, repoRoot } from "../../../../scripts/design-manifest.mjs";
import {
  buildFigmaVariables,
  readFigmaMapping,
  selectionToInstance,
} from "../../../../scripts/figma-adapter.mjs";
import {
  selectionToInstance as penpotSelectionToInstance,
  readPenpotMapping,
} from "../../../../scripts/penpot-adapter.mjs";

const root = repoRoot();
const manifest = JSON.parse(readFileSync(path.join(root, ARTIFACT), "utf8"));
const fixture = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "fixtures/figma-release-note.json"), "utf8"),
);
const penpotFixture = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "fixtures/penpot-release-note.json"), "utf8"),
);
const reference = JSON.parse(
  readFileSync(
    path.join(root, "packages/docs/src/docs/guides/token-pilot/release-note.instance.json"),
    "utf8",
  ),
);

describe("figma adapter", () => {
  it("produces the same public composition as the Penpot fixture", () => {
    const figma = selectionToInstance(fixture, readFigmaMapping(root));
    const penpot = penpotSelectionToInstance(penpotFixture, readPenpotMapping(root));
    expect(figma.errors).toEqual([]);
    expect(penpot.errors).toEqual([]);
    expect(figma.instance).toEqual(reference);
    expect(penpot.instance).toEqual(reference);
    const tsx = renderInstance(figma.instance, manifest);
    expect(tsx).toContain('from "@kamod-ch/ui"');
    expect(tsx).toContain(">Save<");
    expect(tsx).not.toMatch(/<Button[^>]*size=/);
  });

  it("reports an unknown component property at its path", () => {
    const snapshot = structuredClone(fixture);
    snapshot.selection[0].children[0].children[0].componentProperties = {
      Heigth: { type: "TEXT", value: "md" },
    };
    const { errors } = selectionToInstance(snapshot, readFigmaMapping(root));
    expect(errors.join("\n")).toMatch(
      /\/selection\/0\/children\/0\/children\/0\/componentProperties\/Heigth: unbekannte Eigenschaft/,
    );
  });

  it("keeps alias, color space, and alpha outside the lossy variable value", () => {
    const payload = buildFigmaVariables(root);
    expect(payload.access.executed).toBe(false);
    expect(payload.access.fileKey).toBeNull();
    expect(payload.variableModes.map((mode) => mode.name)).toEqual([
      "kamod/light",
      "kamod/dark",
      "watson/light",
      "watson/dark",
    ]);
    const side = payload.sidecar["kamod/light/button.hover-background"];
    expect(side.alias).toBe("color.foreground");
    expect(side["com.kamod.color-alpha"]).toBe(0.9);
    expect(side.colorSpace).toBeTruthy();
    expect(side.visible).toContain("/ 90%");
    const mode = payload.variableModeValues.find(
      (entry) =>
        entry.variableName === "button/hover-background" && entry.modeName === "kamod/light",
    );
    expect(mode.value).toEqual({
      color: { type: "VARIABLE_ALIAS", id: null },
      opacity: 90,
    });
    expect(JSON.stringify(mode.value)).not.toContain("com.kamod.color-alpha");
    expect(payload.sidecar["watson/light/button.hover-background"]["com.kamod.color-alpha"]).toBe(
      null,
    );
  });
});
