import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import { blockPagesPlugin } from "./.preactpress/block-pages-plugin";
import { codeReferencePlugin } from "./.preactpress/code-reference-plugin";
import { componentApiPlugin } from "./.preactpress/component-api-plugin";
import { kamodUiSourceAliasPlugin, kamodUiViteAliases } from "./.preactpress/ui-source-aliases.ts";

const docsRoot = import.meta.dirname;
const preactRoot = resolve(docsRoot, "node_modules/preact");
const openuiSrc = resolve(docsRoot, "../openui/src");

export default defineConfig({
  plugins: [
    kamodUiSourceAliasPlugin(),
    blockPagesPlugin(),
    componentApiPlugin(),
    codeReferencePlugin(),
  ],
  resolve: {
    alias: [
      {
        find: "@kamod-ch/openui/examples",
        replacement: resolve(openuiSrc, "examples/fixtures.ts"),
      },
      { find: "@kamod-ch/openui", replacement: resolve(openuiSrc, "index.ts") },
      { find: /^react$/, replacement: resolve(preactRoot, "compat/dist/compat.mjs") },
      { find: /^react-dom$/, replacement: resolve(preactRoot, "compat/dist/compat.mjs") },
      {
        find: /^react-dom\/client$/,
        replacement: resolve(preactRoot, "compat/dist/compat.mjs"),
      },
      {
        find: /^react\/jsx-runtime$/,
        replacement: resolve(preactRoot, "jsx-runtime/dist/jsxRuntime.mjs"),
      },
      {
        find: /^react\/jsx-dev-runtime$/,
        replacement: resolve(preactRoot, "jsx-runtime/dist/jsxRuntime.mjs"),
      },
      ...kamodUiViteAliases(),
    ],
  },
  test: {
    // Palette documentation reads the shipped declarations as data, including ?raw imports.
    css: { include: [/packages\/themes\/src\/.*\.css/] },
    environment: "node",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", ".preactpress/**/*.test.ts"],
    server: {
      deps: {
        inline: [/@openuidev\//, /preact/],
      },
    },
  },
});
