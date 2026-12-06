import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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

const NUMERIC_BODY = "-?(?:\\d+|\\d*\\.\\d+)";
const NUMERIC = new RegExp(`^${NUMERIC_BODY}$`);

const finiteNumber = (text) => {
  if (typeof text !== "string" || !NUMERIC.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
};

const leafAfter = (leafValue, literal) => {
  if (
    leafValue &&
    typeof leafValue === "object" &&
    typeof leafValue.value === "number" &&
    typeof leafValue.unit === "string"
  ) {
    const unit = leafValue.unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = new RegExp(`^(${NUMERIC_BODY})${unit}$`).exec(literal);
    const value = match ? finiteNumber(match[1]) : null;
    if (value === null) return null;
    return { value, unit: leafValue.unit };
  }
  if (typeof leafValue === "number") return finiteNumber(literal);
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
      const previous = baseMap.get(entryKey(current));
      if (!previous) continue;
      const diverged =
        previous.literal !== current.literal ||
        (previous.alias ?? null) !== (current.alias ?? null) ||
        (previous.alpha ?? null) !== (current.alpha ?? null);
      if (diverged) {
        review.push({
          kind: "removed-conflict",
          path: current.path,
          brand: current.brand,
          mode: current.mode,
          base: previous.literal,
          repo: current.literal,
          alias: current.alias,
          source: current.source,
        });
        continue;
      }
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
    if (after == null) continue;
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

const tokenPathOf = (variableName) => variableName.replaceAll("/", ".");

const modeKey = (modeName, tokenPath) => `${modeName}/${tokenPath}`;

const sameJson = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const isSrgbValue = (value) =>
  value !== null &&
  typeof value === "object" &&
  typeof value.r === "number" &&
  typeof value.g === "number" &&
  typeof value.b === "number";

const aliasValue = (value) => {
  if (!value || typeof value !== "object") return null;
  if (value.type === "VARIABLE_ALIAS") return value;
  if (value.color?.type === "VARIABLE_ALIAS") return value;
  return null;
};

const close = (left, right) => Math.abs(left - right) < 1e-6;

const sameComponents = (side, color) =>
  Array.isArray(side?.components) &&
  side.components.length >= 3 &&
  close(side.components[0], color.r) &&
  close(side.components[1], color.g) &&
  close(side.components[2], color.b);

const hexChannel = (channel) =>
  Math.round(channel * 255)
    .toString(16)
    .padStart(2, "0");

const formatSrgbLiteral = (color, side) => {
  if (color.a === 0) return "transparent";
  const opaque = color.a === undefined || color.a === 1;
  if (opaque && sameComponents(side, color) && side.hex) return side.hex;
  if (opaque) return `#${hexChannel(color.r)}${hexChannel(color.g)}${hexChannel(color.b)}`;
  return null;
};

const formatAlphaPercent = (alpha) => {
  const percent = alpha * 100;
  const nearest = Math.round(percent);
  if (Math.abs(percent - nearest) < 1e-6) return `${nearest}%`;
  return String(alpha);
};

const paintLiteralAlpha = (css, alpha) => {
  if (alpha === 0) return "transparent";
  if (alpha === 1 || alpha == null) return css;
  const match = /^(oklch\([^/]+)\)/.exec(css);
  if (!match) return null;
  return `${match[1]} / ${formatAlphaPercent(alpha)})`;
};

const toolAlpha = (value, side) => {
  if (typeof value?.opacity === "number") return value.opacity / 100;
  if (side?.[ALPHA] != null) return side[ALPHA];
  return null;
};

// variableModeValues is the authoritative per-mode tool record.
// valuesByMode is the nested copy and is used only when that list is absent.
const collectToolValues = (payload, errors) => {
  const listed = new Map();
  const nested = new Map();
  for (const row of payload.variableModeValues ?? []) {
    if (!row?.variableName || !row.modeName) continue;
    const key = modeKey(row.modeName, tokenPathOf(row.variableName));
    if (!listed.has(key)) {
      listed.set(key, row.value);
      continue;
    }
    if (listed.get(key) !== undefined && !sameJson(listed.get(key), row.value)) {
      errors.push(`${key}: variableModeValues nennt widersprüchliche Werte`);
      listed.set(key, undefined);
    }
  }
  for (const variable of payload.variables ?? []) {
    if (!variable?.name) continue;
    for (const [modeName, value] of Object.entries(variable.valuesByMode ?? {})) {
      nested.set(modeKey(modeName, tokenPathOf(variable.name)), value);
    }
  }
  const values = new Map();
  const authoritative = payload.variableModeValues ? listed : nested;
  for (const [key, value] of authoritative) {
    if (value === undefined) continue;
    if (payload.variableModeValues && nested.has(key) && !sameJson(nested.get(key), value)) {
      errors.push(`${key}: variableModeValues und valuesByMode widersprechen sich`);
      continue;
    }
    values.set(key, value);
  }
  return values;
};

const resolveToolLiteral = (key, values, sidecar, stack) => {
  if (stack.includes(key)) return { error: `${key}: Aliaszyklus` };
  if (!values.has(key)) return { error: `${key}: fehlt im Werkzeug` };
  const value = values.get(key);
  const side = sidecar[key];
  if (typeof value === "string") return { literal: value };
  if (typeof value === "number") {
    if (!side?.unit) return { error: `${key}: Zahl ohne Einheit` };
    return { literal: `${value}${side.unit}` };
  }
  if (isSrgbValue(value)) {
    const literal = formatSrgbLiteral(value, side);
    if (literal === null) return { error: `${key}: sRGB-Alpha ist nicht auflösbar` };
    return { literal };
  }
  const alias = aliasValue(value);
  if (!alias) return { error: `${key}: Wert ist nicht auflösbar` };
  if (!side?.alias) return { error: `${key}: Alias ohne Herkunft` };
  const match = /^(kamod|watson)\/(light|dark)\//.exec(key);
  const next = modeKey(`${match[1]}/${match[2]}`, side.alias);
  const resolved = resolveToolLiteral(next, values, sidecar, [...stack, key]);
  if (resolved.error) return { error: `${key}: ${resolved.error}` };
  if (
    typeof alias.opacity === "number" &&
    side[ALPHA] != null &&
    !close(alias.opacity / 100, side[ALPHA])
  ) {
    return {
      error: `${key}: Deckkraft ${alias.opacity / 100} widerspricht ${ALPHA} ${side[ALPHA]}`,
    };
  }
  const alpha = toolAlpha(alias, side);
  const literal = paintLiteralAlpha(resolved.literal, alpha);
  if (literal === null) return { error: `${key}: Alias-Alpha ist nicht auflösbar` };
  return { literal };
};

export const figmaToToolEntries = (payload) => {
  const errors = [];
  const sidecar = payload.sidecar ?? {};
  const values = collectToolValues(payload, errors);
  const entries = [];
  for (const key of values.keys()) {
    const match = /^(kamod|watson)\/(light|dark)\/(.+)$/.exec(key);
    if (!match) {
      errors.push(`${key}: Modus ist nicht kamod oder watson`);
      continue;
    }
    const side = sidecar[key];
    const resolved = resolveToolLiteral(key, values, sidecar, []);
    if (resolved.error) {
      errors.push(resolved.error);
      continue;
    }
    entries.push({
      path: match[3],
      brand: match[1],
      mode: match[2],
      alias: side?.alias ?? null,
      literal: resolved.literal,
      alpha: side?.[ALPHA] ?? null,
    });
  }
  return { entries, errors };
};

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

const diffUsage = () => {
  throw new Error(
    "Verwendung: node scripts/token-diff.mjs diff penpot <tokens.json> <trace.json> <bericht.json> | diff figma <payload.json> <bericht.json> | apply <bericht.json> <arbeitsbaum>",
  );
};

const writeDiff = (tool, reportFile) => {
  const snapshot = readTokenSnapshot();
  const diff = diffTokenViews({
    base: snapshot.entries,
    repo: snapshot.entries,
    tool,
    complete: true,
  });
  writeFileSync(reportFile, `${JSON.stringify(diff, null, 2)}\n`);
  console.log(
    `geschrieben: ${reportFile} proposals=${diff.proposals.length} conflicts=${diff.conflicts.length} removed=${diff.removed.length} review=${diff.review.length} patches=${diff.patches.length}`,
  );
};

if (isMain) {
  const [command, ...args] = process.argv.slice(2);
  try {
    if (command === "diff" && args[0] === "penpot" && args.length === 4) {
      const document = JSON.parse(readFileSync(path.resolve(args[1]), "utf8"));
      const sidecar = JSON.parse(readFileSync(path.resolve(args[2]), "utf8"));
      writeDiff(
        penpotToToolEntries({ document, trace: sidecar.trace ?? sidecar }),
        path.resolve(args[3]),
      );
    } else if (command === "diff" && args[0] === "figma" && args.length === 3) {
      const payload = JSON.parse(readFileSync(path.resolve(args[1]), "utf8"));
      const normalized = figmaToToolEntries(payload);
      if (normalized.errors.length > 0) throw new Error(normalized.errors.join("\n"));
      writeDiff(normalized.entries, path.resolve(args[2]));
    } else if (command === "apply" && args.length === 2) {
      const report = JSON.parse(readFileSync(path.resolve(args[0]), "utf8"));
      const blocked = (report.review ?? []).filter((item) =>
        ["shared-leaf", "removed-conflict"].includes(item.kind),
      );
      if ((report.conflicts ?? []).length > 0 || blocked.length > 0) {
        throw new Error("Diff ist nicht eindeutig anwendbar");
      }
      if ((report.patches ?? []).length === 0) {
        console.log("kein Patch");
      } else {
        const worktree = path.resolve(args[1]);
        execFileSync("git", ["worktree", "add", "--detach", worktree], {
          cwd: repoRoot(),
          stdio: "inherit",
        });
        for (const patch of report.patches) {
          const file = path.join(worktree, patch.file);
          const data = JSON.parse(readFileSync(file, "utf8"));
          applyTokenPatchToDocument(data, patch);
          writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
        }
        console.log(`Patch angewendet: ${worktree}`);
      }
    } else diffUsage();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
