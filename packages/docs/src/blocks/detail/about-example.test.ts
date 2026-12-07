import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import ts from "@typescript/typescript6";
import { describe, expect, it } from "vitest";
import { aboutBlockMetadata } from "../../../../blocks/src/about/metadata";
import { blockCategories } from "../block-categories";
import { createBlockPrompt } from "../block-prompts";
import {
  aboutCopyDestinations,
  aboutImageExample,
  aboutIntegrationText,
  aboutLocalModule,
  aboutReferenceUrl,
  aboutUsageExample,
  aboutWorkspaceImport,
} from "./about-example";

const relativeImport = /from\s+["'](\.[^"']+)["']/g;

function resolveRelative(fromFile: string, specifier: string) {
  const directory = fromFile.split("/").slice(0, -1);
  for (const part of specifier.split("/")) {
    if (part === ".") continue;
    if (part === "..") directory.pop();
    else directory.push(part);
  }
  return directory.join("/");
}

describe("about integration example", () => {
  it("points every relative import at a copied file", () => {
    const destinations = new Set(aboutCopyDestinations);
    expect([...destinations]).toEqual([
      "src/components/blocks/about/about-01/about-01.tsx",
      "src/components/blocks/about/about-01/index.ts",
    ]);
    for (const file of aboutBlockMetadata[0].files) {
      const source = readFileSync(
        resolve(import.meta.dirname, "../../../../blocks", file.path),
        "utf8",
      );
      const destination = aboutCopyDestinations[aboutBlockMetadata[0].files.indexOf(file)]!;
      for (const match of source.matchAll(relativeImport)) {
        const target = resolveRelative(destination, match[1]!);
        const supplied = [...destinations].some(
          (entry) =>
            entry === target || entry.startsWith(`${target}.`) || entry.startsWith(`${target}/`),
        );
        expect(supplied, `${destination} -> ${match[1]}`).toBe(true);
      }
    }
    for (const example of [aboutUsageExample, aboutImageExample]) {
      const specifiers = [...example.matchAll(relativeImport)].map((match) => match[1]);
      expect(specifiers).toEqual([aboutLocalModule]);
      const target = resolveRelative("src/App.tsx", aboutLocalModule);
      expect([...destinations].some((entry) => entry.startsWith(`${target}/`))).toBe(true);
      expect(example).not.toContain("team-workspace");
      expect(example).not.toContain(aboutWorkspaceImport);
    }
  });

  it("builds an About prompt from the local copy, with the workspace import named as private", () => {
    const block = blockCategories.about.blocks[0]!;
    const prompt = createBlockPrompt(
      { ...block, category: "about", preview: block.preview ?? { height: 720 } },
      "setup",
      [],
    );
    expect(prompt).toContain(aboutIntegrationText);
    expect(prompt).toContain(aboutLocalModule);
    expect(prompt).toContain(aboutWorkspaceImport);
    expect(prompt).toContain("private workspace import");
    expect(prompt).toContain(aboutReferenceUrl);
    expect(prompt).toContain("#about-01-installation");
    expect(prompt).not.toContain("team-workspace");
    expect(prompt).not.toContain("login-form");
    expect(prompt).not.toContain("./components/blocks/about/about-01/page");
    for (const destination of aboutCopyDestinations) expect(prompt).toContain(destination);
  });

  it("typechecks the local example against the copied About files", () => {
    const directory = mkdtempSync(
      resolve(import.meta.dirname, "../../../node_modules/.about-guide-"),
    );
    try {
      for (const file of aboutBlockMetadata[0].files) {
        const destination = aboutCopyDestinations[aboutBlockMetadata[0].files.indexOf(file)]!;
        const target = resolve(directory, destination);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(
          target,
          readFileSync(resolve(import.meta.dirname, "../../../../blocks", file.path)),
        );
      }
      const entry = resolve(directory, "src/App.tsx");
      writeFileSync(entry, aboutUsageExample);
      const program = ts.createProgram([entry], {
        noEmit: true,
        strict: true,
        skipLibCheck: true,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        jsx: ts.JsxEmit.ReactJSX,
        jsxImportSource: "preact",
        types: [],
      });
      expect(
        ts.formatDiagnosticsWithColorAndContext(ts.getPreEmitDiagnostics(program), {
          getCanonicalFileName: (path) => path,
          getCurrentDirectory: () => directory,
          getNewLine: () => "\n",
        }),
      ).toBe("");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
