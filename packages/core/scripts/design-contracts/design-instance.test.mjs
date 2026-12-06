/** @vitest-environment node */

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import { h } from "preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import {
  buildDesignInstance,
  checkDesignInstance,
  formatGenerated,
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

  it("rejects a wrong nodes type, a missing field, a bad export name, and a wrong children type before rendering", () => {
    const expectDiagnosis = (value, pattern) => {
      const diagnosis = validateInstance(value, manifest).join("\n");
      expect(diagnosis).toMatch(pattern);
      expect(() => renderInstance(value, manifest)).toThrow(pattern);
    };

    const nodesObject = structuredClone(instance);
    nodesObject.nodes = { card: nodesObject.nodes[0] };
    expectDiagnosis(nodesObject, /\/nodes: ist kein Array/);

    const missingExport = structuredClone(instance);
    delete missingExport.exportName;
    expectDiagnosis(missingExport, /\/exportName: fehlt/);

    const badExport = structuredClone(instance);
    badExport.exportName = "release-note";
    expectDiagnosis(badExport, /\/exportName: entspricht nicht dem Muster/);

    const badChildren = structuredClone(instance);
    badChildren.nodes[0].children = "header";
    expectDiagnosis(badChildren, /\/nodes\/0\/children: ist kein Array/);

    expect(validateInstance(instance, manifest)).toEqual([]);
    const rendered = renderInstance(instance, manifest);
    expect(rendered).toContain("export function ReleaseNoteCard()");
    expect(rendered).toContain('type="button"');
    expect(rendered).not.toMatch(/<Button[^>]*size=/);
  });

  it("serializes quotes, entities, and newlines into the DOM and keeps refs, booleans, and numbers", async () => {
    const quoted = structuredClone(instance);
    const input = quoted.nodes.find((node) => node.id === "input");
    input.props.defaultValue = 'Artikel "Entwurf"';
    input.props["aria-label"] = "A & B\n&amp;";
    input.props.disabled = false;
    const error = quoted.nodes.find((node) => node.id === "error");
    error.text = "A & B\n&amp;";
    error.className = 'quote "class" &amp;';
    const source = renderInstance(quoted, manifest);
    expect(source).toContain('defaultValue={"Artikel \\"Entwurf\\""}');
    expect(source).toContain('aria-label={"A & B\\n&amp;"}');
    expect(source).toContain('class={"quote \\"class\\" &amp;"}');
    expect(source).toContain('>{"A & B\\n&amp;"}</p>');
    expect(source).toContain("disabled={false}");
    expect(source).toContain("for={inputId}");
    expect(source).toContain("id={inputId}");
    expect(source).toContain("aria-describedby={errorId}");
    expect(source).not.toContain('defaultValue="Artikel');

    const enabled = structuredClone(instance);
    enabled.nodes.find((node) => node.id === "save").props.disabled = true;
    expect(renderInstance(enabled, manifest)).toContain('<Button type="button" disabled>');
    const numbered = structuredClone(instance);
    numbered.nodes.find((node) => node.id === "save").props.disabled = 2;
    const numberedSource = renderInstance(numbered, manifest);
    expect(numberedSource).toContain("disabled={2}");

    const docsRequire = createRequire(path.join(root, "packages/docs/package.json"));
    const esbuild = docsRequire(createRequire(docsRequire.resolve("vite")).resolve("esbuild"));
    const dir = mkdtempSync(path.join(root, "packages/docs/scripts/.instance-literal-"));
    const outfile = path.join(dir, "card.js");
    try {
      const compiledNumber = await esbuild.transform(numberedSource, {
        loader: "tsx",
        jsx: "automatic",
        jsxImportSource: "preact",
        format: "esm",
        sourcefile: "numbered.tsx",
      });
      expect(compiledNumber.code).toContain("disabled: 2");
      await esbuild.build({
        stdin: {
          contents: source,
          loader: "tsx",
          resolveDir: path.join(root, "packages/core"),
          sourcefile: "card.tsx",
        },
        absWorkingDir: path.join(root, "packages/core"),
        bundle: true,
        format: "esm",
        jsx: "automatic",
        jsxImportSource: "preact",
        outfile,
        external: ["preact", "preact/*"],
        alias: { "@kamod-ch/ui": path.join(root, "packages/core/src/index.ts") },
        loader: { ".css": "empty" },
      });
      const mod = await import(pathToFileURL(outfile).href);
      const html = renderToString(
        h("div", null, h(mod.ReleaseNoteCard, null), h(mod.ReleaseNoteCard, null)),
      );
      const document = new JSDOM(html).window.document;
      const inputs = [...document.querySelectorAll('[data-slot="input"]')];
      expect(inputs).toHaveLength(2);
      const links = inputs.map((node) => {
        const id = node.getAttribute("id");
        const label = [...document.querySelectorAll("label")].find(
          (item) => item.getAttribute("for") === id,
        );
        const errorId = node.getAttribute("aria-describedby");
        const message = document.getElementById(errorId ?? "");
        expect(label?.textContent).toBe("Title");
        expect(node.defaultValue).toBe('Artikel "Entwurf"');
        expect(node.getAttribute("aria-label")).toBe("A & B\n&amp;");
        expect(node.hasAttribute("disabled")).toBe(false);
        expect(message?.textContent).toBe("A & B\n&amp;");
        expect(message?.getAttribute("class")).toBe('quote "class" &amp;');
        expect(message?.getAttribute("role")).toBe("alert");
        return { id, errorId };
      });
      expect(links[0].id).toBeTruthy();
      expect(links[0].id).not.toBe(links[1].id);
      expect(links[0].errorId).not.toBe(links[1].errorId);
      expect(links[0].errorId).not.toBe(links[1].id);
      expect(links[0].id).not.toBe(links[1].errorId);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
