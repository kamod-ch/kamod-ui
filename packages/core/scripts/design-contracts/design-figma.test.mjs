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
import { normalizeInstance } from "../../../../scripts/instance-ids.mjs";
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
    expect(figma.instance.root).toBe("n1x1");
    expect(figma.instance.nodes.map((node) => node.id)).toEqual([
      "n1x1",
      "n1x2",
      "n1x3",
      "n1x4",
      "n1x5",
      "n1x6",
      "n1x7",
      "n1x8",
      "n1x9",
      "n1x10",
      "n1x11",
      "n1x12",
    ]);
    expect(normalizeInstance(figma.instance)).toEqual(normalizeInstance(reference));
    expect(normalizeInstance(penpot.instance)).toEqual(normalizeInstance(reference));
    const tsx = renderInstance(figma.instance, manifest);
    expect(tsx).toContain('from "@kamod-ch/ui"');
    expect(tsx).toContain(">Save<");
    expect(tsx).not.toMatch(/<Button[^>]*size=/);
  });

  it("distinguishes equal names and keeps ids when a layer is renamed", () => {
    const mapping = readFigmaMapping(root);
    const text = (id, name, data = {}, characters = "A") => ({
      id,
      name,
      type: "TEXT",
      characters,
      sharedPluginData: { kamod: { component: "native.text", ...data } },
    });
    const snapshot = {
      selection: [
        {
          id: "5:1",
          name: "group",
          sharedPluginData: { kamod: { component: "native.layout" } },
          children: [
            text("5:2", "note", {}, "A"),
            text("5:3", "note", { describedBy: "5:2" }, "B"),
          ],
        },
      ],
    };
    const first = selectionToInstance(snapshot, mapping);
    expect(first.errors).toEqual([]);
    expect(first.instance.root).toBe("n5x1");
    expect(first.instance.nodes[0].children).toEqual(["n5x2", "n5x3"]);
    expect(first.instance.nodes[2].parent).toBe("n5x1");
    expect(first.instance.nodes[2].props["aria-describedby"]).toEqual({ $ref: "n5x2" });
    const renamed = structuredClone(snapshot);
    renamed.selection[0].children[1].name = "renamed note";
    expect(selectionToInstance(renamed, mapping).instance).toEqual(first.instance);
    expect(selectionToInstance(snapshot, mapping).instance).toEqual(first.instance);

    const copies = {
      selection: [
        {
          id: "7:1",
          name: "board",
          sharedPluginData: { kamod: { component: "native.layout", id: "board" } },
          children: [
            text("7:2", "field", { id: "field", for: "7:3" }, "A"),
            text("7:3", "field", { id: "field" }, "B"),
          ],
        },
      ],
    };
    const copied = selectionToInstance(copies, mapping);
    expect(copied.errors).toEqual([]);
    expect(copied.instance.root).toBe("board");
    expect(copied.instance.nodes[0].children).toEqual(["n7x2", "n7x3"]);
    expect(copied.instance.nodes[1].props.for).toEqual({ $ref: "n7x3" });

    const collided = selectionToInstance(
      {
        selection: [
          {
            id: "6:1",
            name: "same",
            sharedPluginData: { kamod: { component: "native.layout" } },
            children: [text("6-1", "same"), text("6:1b", "same")],
          },
        ],
      },
      mapping,
    );
    expect(collided.errors).toEqual([]);
    expect(collided.instance.nodes[0].id).toBe("n6x1");
    expect(collided.instance.nodes[1].id).not.toBe("n6x1");
    expect(collided.instance.nodes[1].id).not.toBe("same");
    expect(new Set(collided.instance.nodes.map((node) => node.id)).size).toBe(3);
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
    const footer = payload.variableModeValues.find(
      (entry) =>
        entry.variableName === "card/footer-background" && entry.modeName === "watson/light",
    );
    expect(footer.value).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const white = payload.variableModeValues.find(
      (entry) => entry.variableName === "color/white" && entry.modeName === "kamod/light",
    );
    expect(white.value).toEqual({ r: 1, g: 1, b: 1, a: 1 });
  });
});
