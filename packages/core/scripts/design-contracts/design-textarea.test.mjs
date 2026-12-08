/** @vitest-environment node */

import { readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import { h } from "preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { formatGenerated, renderInstance } from "../../../../scripts/design-instance.mjs";
import { ARTIFACT, buildDesignManifest, repoRoot } from "../../../../scripts/design-manifest.mjs";

const root = repoRoot();
const fixtureDir = path.join(root, "packages/core/scripts/design-contracts/fixtures");
const instancePath = path.join(fixtureDir, "textarea-note.instance.json");
const generatedPath = path.join(fixtureDir, "TextareaNote.tsx");
const instance = JSON.parse(readFileSync(instancePath, "utf8"));

describe("textarea instance", () => {
  it("emits a public Textarea import and keeps two notes distinguishable", async () => {
    const { manifest } = await buildDesignManifest(root);
    const checkedIn = JSON.parse(readFileSync(path.join(root, ARTIFACT), "utf8"));
    expect(checkedIn.families.map((family) => family.id)).toContain("kamod.textarea");
    const source = renderInstance(instance, manifest, {
      schemaPath: path.join(root, "packages/core/src/design/instance.schema.json"),
      instancePath,
      sourceName: "textarea-note.instance.json",
    });
    const formatted = formatGenerated(source, root);
    expect(formatted).toBe(readFileSync(generatedPath, "utf8"));
    expect(formatted).toContain('import { Textarea } from "@kamod-ch/ui";');
    expect(formatted).toContain('defaultValue={"First line\\nSecond line"}');
    expect(formatted).toContain("for={noteId}");
    expect(formatted).toContain("aria-describedby={errorId}");

    const docsRequire = createRequire(path.join(root, "packages/docs/package.json"));
    const esbuild = docsRequire(createRequire(docsRequire.resolve("vite")).resolve("esbuild"));
    const outfile = path.join(fixtureDir, ".textarea-note.js");
    try {
      await esbuild.build({
        stdin: {
          contents: source,
          loader: "tsx",
          resolveDir: path.join(root, "packages/core"),
          sourcefile: "TextareaNote.tsx",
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
      const mod = await import(`${pathToFileURL(outfile).href}?t=${Date.now()}`);
      const html = renderToString(
        h("div", null, h(mod.TextareaNote, null), h(mod.TextareaNote, null)),
      );
      const document = new JSDOM(html).window.document;
      const fields = [...document.querySelectorAll('[data-slot="textarea"]')];
      expect(fields).toHaveLength(2);
      const links = fields.map((node) => {
        const id = node.getAttribute("id");
        const label = [...document.querySelectorAll("label")].find(
          (item) => item.getAttribute("for") === id,
        );
        const errorId = node.getAttribute("aria-describedby");
        expect(label?.textContent).toBe("Notes");
        expect(node.defaultValue).toBe("First line\nSecond line");
        expect(node.getAttribute("aria-invalid")).toBe("true");
        expect(document.getElementById(errorId ?? "")?.textContent).toBe("Add a second line.");
        return { id, errorId };
      });
      expect(links[0].id).toBeTruthy();
      expect(links[0].id).not.toBe(links[1].id);
      expect(links[0].errorId).not.toBe(links[1].errorId);
    } finally {
      rmSync(outfile, { force: true });
    }
  }, 30000);
});
