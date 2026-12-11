import { readFileSync } from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { renderInstance } from "../../../../scripts/design-instance.mjs";
import { ARTIFACT, repoRoot } from "../../../../scripts/design-manifest.mjs";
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
    expect(instance).toEqual(reference);
    const header = instance.nodes.find((node) => node.id === "header");
    expect(header.children).toEqual(["badge", "title", "description"]);
    const input = instance.nodes.find((node) => node.id === "input");
    expect(input.props.size).toBe("md");
    expect(input.props["aria-describedby"]).toEqual({ $ref: "error" });
    const label = instance.nodes.find((node) => node.id === "label");
    expect(label.props.for).toEqual({ $ref: "input" });
    const tsx = renderInstance(instance, manifest);
    expect(tsx).toContain('from "@kamod-ch/ui"');
    expect(tsx).toContain('type="button"');
    expect(tsx).toContain("Save");
    expect(tsx).not.toMatch(/<Button[^>]*size=/);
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
