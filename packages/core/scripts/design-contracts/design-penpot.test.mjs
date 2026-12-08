import { readFileSync } from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { renderInstance } from "../../../../scripts/design-instance.mjs";
import { ARTIFACT, repoRoot } from "../../../../scripts/design-manifest.mjs";
import { normalizeInstance } from "../../../../scripts/instance-ids.mjs";
import {
  buildPenpotTokens,
  penpotTokenZip,
  readPenpotMapping,
  selectionToInstance,
} from "../../../../scripts/penpot-adapter.mjs";

const root = repoRoot();
const manifest = JSON.parse(readFileSync(path.join(root, ARTIFACT), "utf8"));
const fixture = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "fixtures/penpot-release-note.json"), "utf8"),
);
const reference = JSON.parse(
  readFileSync(
    path.join(root, "packages/docs/src/docs/guides/token-pilot/release-note.instance.json"),
    "utf8",
  ),
);

const zipNames = (buffer) => {
  const names = [];
  let offset = 0;
  while (offset < buffer.length - 4 && buffer.readUInt32LE(offset) === 0x04034b50) {
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const compressedLength = buffer.readUInt32LE(offset + 18);
    const name = buffer.subarray(offset + 30, offset + 30 + nameLength).toString();
    names.push(name);
    offset += 30 + nameLength + extraLength + compressedLength;
  }
  return names;
};

describe("penpot adapter", () => {
  it("turns the release-note fixture into the existing TSX generator input", () => {
    const mapping = readPenpotMapping(root);
    const { instance, errors } = selectionToInstance(fixture, mapping);
    expect(errors).toEqual([]);
    expect(instance.nodes[0].id).toBe("fixture-card");
    expect(normalizeInstance(instance)).toEqual(normalizeInstance(reference));
    const componentOf = (id) => instance.nodes.find((node) => node.id === id).component;
    const header = instance.nodes.find((node) => node.component === "kamod.card.header");
    expect(header.children.map(componentOf)).toEqual([
      "kamod.badge",
      "kamod.card.title",
      "kamod.card.description",
    ]);
    const input = instance.nodes.find((node) => node.component === "kamod.input");
    const label = instance.nodes.find((node) => node.component === "native.label");
    const error = instance.nodes.find((node) => node.component === "native.text");
    expect(input.props.size).toBe("md");
    expect(input.props["aria-describedby"]).toEqual({ $ref: error.id });
    expect(label.props.for).toEqual({ $ref: input.id });
    const tsx = renderInstance(instance, manifest);
    expect(tsx).toContain('from "@kamod-ch/ui"');
    expect(tsx).toContain('type="button"');
    expect(tsx).toContain("Save");
    expect(tsx).not.toMatch(/<Button[^>]*size=/);
  });

  it("distinguishes equal names and keeps ids when a layer is renamed", () => {
    const mapping = readPenpotMapping(root);
    const text = (id, name, data = {}, characters = "A") => ({
      id,
      name,
      type: "text",
      characters,
      pluginData: { "kamod.component": "native.text", ...data },
    });
    const snapshot = {
      selection: [
        {
          id: "group-1",
          name: "group",
          pluginData: { "kamod.component": "native.layout" },
          children: [
            text("left-note", "note", {}, "A"),
            text("right-note", "note", { "kamod.describedBy": "left-note" }, "B"),
          ],
        },
      ],
    };
    const first = selectionToInstance(snapshot, mapping);
    expect(first.errors).toEqual([]);
    expect(first.instance.root).toBe("group-1");
    expect(first.instance.nodes[0].children).toEqual(["left-note", "right-note"]);
    expect(first.instance.nodes[2].parent).toBe("group-1");
    expect(first.instance.nodes[2].props["aria-describedby"]).toEqual({ $ref: "left-note" });
    const renamed = structuredClone(snapshot);
    renamed.selection[0].children[1].name = "renamed note";
    expect(selectionToInstance(renamed, mapping).instance).toEqual(first.instance);
    expect(selectionToInstance(snapshot, mapping).instance).toEqual(first.instance);

    const copies = {
      selection: [
        {
          id: "board-1",
          name: "board",
          pluginData: { "kamod.component": "native.layout", "kamod.id": "board" },
          children: [
            text("copy-a", "field", { "kamod.id": "field", "kamod.for": "copy-b" }, "A"),
            text("copy-b", "field", { "kamod.id": "field" }, "B"),
          ],
        },
      ],
    };
    const copied = selectionToInstance(copies, mapping);
    expect(copied.errors).toEqual([]);
    expect(copied.instance.root).toBe("board");
    expect(copied.instance.nodes[0].children).toEqual(["copy-a", "copy-b"]);
    expect(copied.instance.nodes[1].props.for).toEqual({ $ref: "copy-b" });
  });

  it("reports an unknown component at the selection path", () => {
    const snapshot = structuredClone(fixture);
    snapshot.selection[0].children[0].children[0].pluginData["kamod.component"] = "kamod.missing";
    const { errors } = selectionToInstance(snapshot, readPenpotMapping(root));
    expect(errors.join("\n")).toMatch(
      /\/selection\/0\/children\/0\/children\/0\/pluginData\/kamod\.component: unbekannte Komponente kamod\.missing/,
    );
  });

  it("keeps the hover alias and alpha outside the lossy token file", () => {
    const { document, trace, visible } = buildPenpotTokens(root);
    const lossy = JSON.stringify(document);
    expect(lossy).not.toContain("com.kamod.color-alpha");
    expect(trace).toContainEqual(
      expect.objectContaining({
        path: "button.hover-background",
        alias: "color.foreground",
        "com.kamod.color-alpha": 0.9,
        source: "packages/themes/tokens/components/kamod.json",
      }),
    );
    expect(visible["kamod/light"].css).toContain("/ 90%");
    expect(visible["watson/light"]["com.kamod.color-alpha"]).toBeNull();
    const zip = penpotTokenZip(document);
    const names = zipNames(zip);
    expect(names).toContain("$metadata.json");
    expect(names).toContain("$themes.json");
    expect(names).toContain("components/kamod.json");
    let offset = 0;
    let metadata = "";
    while (offset < zip.length - 4 && zip.readUInt32LE(offset) === 0x04034b50) {
      const nameLength = zip.readUInt16LE(offset + 26);
      const extraLength = zip.readUInt16LE(offset + 28);
      const compressedLength = zip.readUInt32LE(offset + 18);
      const name = zip.subarray(offset + 30, offset + 30 + nameLength).toString();
      const start = offset + 30 + nameLength + extraLength;
      const compressed = zip.subarray(start, start + compressedLength);
      if (name === "$metadata.json") metadata = inflateRawSync(compressed).toString();
      offset = start + compressedLength;
    }
    expect(JSON.parse(metadata).tokenSetOrder).toContain("components/kamod");
  });
});
