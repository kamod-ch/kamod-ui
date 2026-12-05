import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildDesignInstance,
  checkDesignInstance,
  formatGenerated,
  GENERATED_FILE,
  INSTANCE_FILE,
  renderInstance,
  validateInstance,
} from "../../../../scripts/design-instance.mjs";
import { ARTIFACT, repoRoot } from "../../../../scripts/design-manifest.mjs";

const root = repoRoot();
const manifest = JSON.parse(readFileSync(path.join(root, ARTIFACT), "utf8"));
const instance = JSON.parse(readFileSync(path.join(root, INSTANCE_FILE), "utf8"));

describe("design instance", () => {
  it("keeps the generated card in sync and emits special text as a text expression", () => {
    const first = buildDesignInstance(root);
    const second = buildDesignInstance(root);
    expect(second.text).toBe(first.text);
    expect(checkDesignInstance(root)).toEqual([]);
    expect(first.text).toContain('type="button"');
    expect(first.text).not.toMatch(/<Button[^>]*size=/);
    const quoted = structuredClone(instance);
    const description = quoted.nodes.find((node) => node.id === "description");
    description.text = 'Say "hi" (now)\nnext';
    const formatted = formatGenerated(renderInstance(quoted, manifest), root);
    expect(formatted).toMatch(/<CardDescription>\{'Say "hi" \(now\)\\nnext'\}<\/CardDescription>/);
  });

  it("reports an unknown component, a bad reference, a wrong parent, and an invalid prop", () => {
    const unknown = structuredClone(instance);
    unknown.nodes.find((node) => node.id === "save").component = "kamod.missing";
    expect(validateInstance(unknown, manifest).join("\n")).toMatch(
      /\/nodes\/save\/component: unbekannte Komponente kamod\.missing/,
    );

    const missingRef = structuredClone(instance);
    missingRef.nodes.find((node) => node.id === "label").props.for = { $ref: "absent" };
    expect(validateInstance(missingRef, manifest).join("\n")).toMatch(
      /\/nodes\/label\/props\/for\/\$ref: unbekannte Referenz absent/,
    );

    const wrongParent = structuredClone(instance);
    const title = wrongParent.nodes.find((node) => node.id === "title");
    title.parent = "footer";
    wrongParent.nodes.find((node) => node.id === "header").children = ["badge", "description"];
    wrongParent.nodes.find((node) => node.id === "footer").children = ["title", "save"];
    expect(validateInstance(wrongParent, manifest).join("\n")).toMatch(
      /\/nodes\/title\/parent: kamod\.card\.title erwartet kamod\.card\.header/,
    );

    const badProp = structuredClone(instance);
    badProp.nodes.find((node) => node.id === "save").props.size = "huge";
    expect(validateInstance(badProp, manifest).join("\n")).toMatch(
      /\/nodes\/save\/props\/size: ungültiger Wert "huge"/,
    );
  });
});
