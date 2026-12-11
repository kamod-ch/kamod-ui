import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  aliasOf,
  formatResolvedCss,
  mergeTokenDocuments,
  resolveToken,
} from "../packages/themes/scripts/tokens/build-tokens.mjs";
import { gitRevision, repoRoot } from "./design-manifest.mjs";

const ALPHA = "com.kamod.color-alpha";
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

const isToken = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value) && "$value" in value;

const walkTokens = (node, prefix, visit) => {
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    const tokenPath = [...prefix, key].join(".");
    if (isToken(value)) visit(tokenPath, value);
    else if (value && typeof value === "object") walkTokens(value, [...prefix, key], visit);
  }
};

const entryKey = (entry) => `${entry.brand}/${entry.mode}/${entry.path}`;

const leafAfter = (leafValue, literal) => {
  if (leafValue && typeof leafValue.value === "number" && typeof leafValue.unit === "string") {
    const match = new RegExp(`^(-?\\d*\\.?\\d+)${leafValue.unit}$`).exec(literal);
    if (!match) return null;
    return { value: Number(match[1]), unit: leafValue.unit };
  }
  if (typeof leafValue === "number" && /^-?\d*(\.\d+)?$/.test(literal)) return Number(literal);
  return null;
};

export const readTokenSnapshot = (root = repoRoot()) => {
  const tokensRoot = path.join(root, "packages/themes/tokens");
  const manifest = readJson(path.join(tokensRoot, "manifest.json"));
  const combos = new Map();
  for (const [brand, modes] of Object.entries(manifest.combinations)) {
    for (const [mode, members] of Object.entries(modes)) {
      const { tree, origin } = mergeTokenDocuments(
        members.map((file) => ({ file, data: readJson(path.join(tokensRoot, file)) })),
      );
      const tokens = new Map();
      walkTokens(tree, [], (tokenPath, token) => {
        tokens.set(tokenPath, {
          path: tokenPath,
          file: origin.get(tokenPath),
          type: token.$type,
          value: token.$value,
          alpha: token.$extensions?.[ALPHA],
        });
      });
      combos.set(`${brand}/${mode}`, tokens);
    }
  }
  const entries = [];
  for (const [brand, modes] of Object.entries(manifest.combinations)) {
    for (const mode of Object.keys(modes)) {
      const own = combos.get(`${brand}/${mode}`);
      const fallback = brand === "kamod" ? null : combos.get(`kamod/${mode}`);
      const paths = new Set([...own.keys(), ...(fallback?.keys() ?? [])]);
      for (const tokenPath of paths) {
        if (own.has(tokenPath)) {
          const token = own.get(tokenPath);
          const resolved = resolveToken(tokenPath, own, []);
          entries.push({
            path: tokenPath,
            brand,
            mode,
            status: "defined",
            alias: aliasOf(token.value),
            literal: formatResolvedCss(resolved),
            alpha: token.alpha ?? null,
            source: `packages/themes/tokens/${token.file}`,
            inheritedFrom: null,
            leafPath: resolved.path,
            leafFile: `packages/themes/tokens/${resolved.file}`,
            leafValue: resolved.value,
          });
          continue;
        }
        const inherited = fallback.get(tokenPath);
        const resolved = resolveToken(tokenPath, fallback, []);
        entries.push({
          path: tokenPath,
          brand,
          mode,
          status: "inherited",
          alias: null,
          literal: formatResolvedCss(resolved),
          alpha: inherited.alpha ?? null,
          source: null,
          inheritedFrom: `kamod/${mode}`,
          leafPath: null,
          leafFile: null,
          leafValue: null,
        });
      }
    }
  }
  const canonical = entries
    .map(({ leafValue, ...entry }) => entry)
    .sort((a, b) => entryKey(a).localeCompare(entryKey(b)));
  const contentHash = createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
  return { revision: gitRevision(root), contentHash, entries };
};

const index = (entries) => new Map(entries.map((entry) => [entryKey(entry), entry]));

export const diffTokenViews = ({ base, repo, tool, complete = false }) => {
  const baseMap = index(base);
  const repoMap = index(repo);
  const toolMap = index(tool);
  const proposals = [];
  const conflicts = [];
  const lossy = [];
  const unknown = [];
  const removed = [];
  const review = [];
  if (complete) {
    for (const current of repo) {
      if (current.status !== "defined" || toolMap.has(entryKey(current))) continue;
      removed.push({
        path: current.path,
        brand: current.brand,
        mode: current.mode,
        alias: current.alias,
        source: current.source,
      });
    }
  }
  for (const entry of tool) {
    if (!repoMap.has(entryKey(entry)) && !baseMap.has(entryKey(entry))) unknown.push(entry);
  }
  for (const current of repo) {
    const key = entryKey(current);
    const previous = baseMap.get(key);
    const exported = toolMap.get(key);
    if (!exported) continue;
    if (current.status === "inherited") {
      if (exported.literal === current.literal && !exported.alias) continue;
      review.push({
        kind: "inherited-override",
        path: current.path,
        brand: current.brand,
        mode: current.mode,
        before: current.literal,
        after: exported.literal,
        alias: current.alias,
        source: current.source,
        inheritedFrom: current.inheritedFrom,
      });
      continue;
    }
    if (current.alpha != null && exported.alpha == null) {
      lossy.push({
        path: current.path,
        brand: current.brand,
        mode: current.mode,
        before: current.alpha,
        after: null,
        alias: current.alias,
        source: current.source,
        extension: ALPHA,
      });
      continue;
    }
    if (current.alias && !exported.alias && exported.literal === current.literal) {
      review.push({
        kind: "alias-preserved",
        path: current.path,
        brand: current.brand,
        mode: current.mode,
        before: current.alias,
        after: null,
        literal: current.literal,
        source: current.source,
      });
      continue;
    }
    if (
      exported.alias &&
      current.alias &&
      exported.alias !== current.alias &&
      exported.literal === current.literal
    ) {
      review.push({
        kind: "alias",
        path: current.path,
        brand: current.brand,
        mode: current.mode,
        before: current.alias,
        after: exported.alias,
        literal: current.literal,
        source: current.source,
      });
      continue;
    }
    const repoLiteral = current.literal;
    const baseLiteral = previous?.literal ?? repoLiteral;
    const toolLiteral = exported.literal;
    const repoChanged = repoLiteral !== baseLiteral;
    const toolChanged = toolLiteral !== baseLiteral;
    if (repoChanged && toolChanged && repoLiteral !== toolLiteral) {
      conflicts.push({
        path: current.path,
        brand: current.brand,
        mode: current.mode,
        base: baseLiteral,
        repo: repoLiteral,
        tool: toolLiteral,
        alias: current.alias,
        source: current.leafFile,
      });
      continue;
    }
    if (toolChanged && toolLiteral === repoLiteral) {
      review.push({
        kind: "agreed",
        path: current.path,
        brand: current.brand,
        mode: current.mode,
        before: baseLiteral,
        after: toolLiteral,
        alias: current.alias,
        source: current.leafFile,
      });
      continue;
    }
    if (toolChanged && toolLiteral !== repoLiteral) {
      const affectedAliases = [
        ...new Set(
          repo
            .filter(
              (entry) =>
                entry.status === "defined" && entry.leafPath === current.leafPath && entry.alias,
            )
            .map((entry) => entry.alias),
        ),
      ];
      proposals.push({
        path: current.path,
        brand: current.brand,
        mode: current.mode,
        before: repoLiteral,
        after: toolLiteral,
        alias: current.alias,
        affectedAliases,
        source: current.leafFile,
        leafPath: current.leafPath,
        leafFile: current.leafFile,
        leafValue: current.leafValue,
      });
    }
  }
  const { patches, held } = patchesFor(proposals, repo);
  return { proposals, conflicts, lossy, unknown, removed, review: [...review, ...held], patches };
};

const patchesFor = (proposals, repo) => {
  const groups = new Map();
  for (const proposal of proposals) {
    if (!proposal.leafPath) continue;
    const group = groups.get(proposal.leafPath) ?? [];
    group.push(proposal);
    groups.set(proposal.leafPath, group);
  }
  const patches = [];
  const held = [];
  for (const [leafPath, group] of groups) {
    const shares = repo.filter(
      (entry) => entry.status === "defined" && entry.leafPath === leafPath,
    );
    const desired = new Map(group.map((proposal) => [entryKey(proposal), proposal.after]));
    const targets = shares.map((entry) => desired.get(entryKey(entry)) ?? entry.literal);
    if (new Set(targets).size !== 1) {
      held.push({
        kind: "shared-leaf",
        path: leafPath,
        source: group[0].leafFile,
        literals: [...new Set(targets)],
      });
      continue;
    }
    const afterLiteral = targets[0];
    if (shares.every((entry) => entry.literal === afterLiteral)) continue;
    const sample = group[0];
    const after = leafAfter(sample.leafValue, afterLiteral);
    if (!after) continue;
    patches.push({
      file: sample.leafFile,
      pointer: leafPath.split("."),
      before: sample.leafValue,
      after,
      affects: shares.map((entry) => ({
        path: entry.path,
        brand: entry.brand,
        mode: entry.mode,
        alias: entry.alias,
      })),
      source: sample.leafFile,
    });
  }
  return { patches, held };
};

export const applyTokenPatchToDocument = (data, patch) => {
  let node = data;
  for (const key of patch.pointer) {
    if (!node || typeof node !== "object" || !(key in node)) {
      throw new Error(`Patch-Bereich fehlt: ${patch.file} ${patch.pointer.join(".")}`);
    }
    node = node[key];
  }
  if (JSON.stringify(node.$value) !== JSON.stringify(patch.before)) {
    throw new Error(`Patch-Bereich stimmt nicht: ${patch.file} ${patch.pointer.join(".")}`);
  }
  node.$value = patch.after;
  return data;
};

const penpotAlias = (value) =>
  typeof value === "string" && /^\{[^{}]+\}$/.test(value) ? value.slice(1, -1) : null;

const paintExportedAlpha = (css, alpha) => {
  if (alpha == null || alpha === 1) return css;
  if (alpha === 0) return "transparent";
  const match = /^oklch\(([^/]*)\)$/.exec(css);
  if (!match) return css;
  const percent = alpha * 100;
  const nearest = Math.round(percent);
  const text = Math.abs(percent - nearest) < 1e-6 ? `${nearest}%` : String(alpha);
  return `oklch(${match[1].trim()} / ${text})`;
};

const collectPenpotTokens = (node, prefix, tokens) => {
  if (!node || typeof node !== "object") return;
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    const tokenPath = [...prefix, key].join(".");
    if (value && typeof value === "object" && "$value" in value) tokens.set(tokenPath, value);
    else collectPenpotTokens(value, [...prefix, key], tokens);
  }
};

const penpotLiteral = (tokenPath, tokens, alpha, trace, enabled, stack = []) => {
  const token = tokens.get(tokenPath);
  if (!token || stack.includes(tokenPath)) return null;
  const alias = penpotAlias(token.$value);
  if (alias) return penpotLiteral(alias, tokens, alpha, trace, enabled, [...stack, tokenPath]);
  const leaf = (trace ?? []).find(
    (item) =>
      item.path === tokenPath &&
      enabled.includes(
        item.source.replace(/^packages\/themes\/tokens\//, "").replace(/\.json$/, ""),
      ),
  );
  const paintWith = alpha != null ? alpha : (leaf?.valueAlpha ?? null);
  return paintExportedAlpha(String(token.$value), paintWith);
};

export const penpotToToolEntries = ({ document, trace }) => {
  const entries = [];
  for (const theme of document.$themes ?? []) {
    const [brand, mode] = theme.name.split("/");
    const enabled = Object.entries(theme.selectedTokenSets ?? {})
      .filter(([, state]) => state === "enabled")
      .map(([name]) => name);
    const tokens = new Map();
    for (const name of enabled) collectPenpotTokens(document[name], [], tokens);
    for (const tokenPath of tokens.keys()) {
      const traced = (trace ?? []).find(
        (item) =>
          item.path === tokenPath &&
          enabled.includes(
            item.source.replace(/^packages\/themes\/tokens\//, "").replace(/\.json$/, ""),
          ),
      );
      const alpha = traced ? traced[ALPHA] : null;
      const token = tokens.get(tokenPath);
      entries.push({
        path: tokenPath,
        brand,
        mode,
        alias: penpotAlias(token.$value),
        literal: penpotLiteral(tokenPath, tokens, alpha, trace, enabled),
        alpha,
      });
    }
  }
  return entries;
};

export const figmaToToolEntries = (payload) =>
  Object.entries(payload.sidecar ?? {}).map(([key, side]) => {
    const match = /^(kamod|watson)\/(light|dark)\/(.+)$/.exec(key);
    return {
      path: match[3],
      brand: match[1],
      mode: match[2],
      alias: side.alias,
      literal: side.visible,
      alpha: side[ALPHA],
    };
  });
