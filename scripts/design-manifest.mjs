import { execFileSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkPilotContracts } from "../packages/core/scripts/design-contracts/check-design-contract.mjs";
import {
  aliasOf,
  loadManifest,
  mergeTokenDocuments,
  overlaidTokenFile,
  resolveToken,
  validateTokens,
} from "../packages/themes/scripts/tokens/build-tokens.mjs";
import { buildComponentApiManifest, recipeVariants } from "./component-api-manifest.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

let cssTextOverlay = null;

export const withCssText = async (files, run) => {
  const previous = cssTextOverlay;
  cssTextOverlay = files;
  try {
    return await run();
  } finally {
    cssTextOverlay = previous;
  }
};

let artifactTextOverlay = null;

export const withArtifactText = async (text, run) => {
  const previous = artifactTextOverlay;
  artifactTextOverlay = text;
  try {
    return await run();
  } finally {
    artifactTextOverlay = previous;
  }
};

export const SCHEMA_VERSION = 1;
export const ARTIFACT = "packages/core/src/design/design-system.manifest.json";
export const BASE_REVISION_ENV = "DESIGN_MANIFEST_BASE";
const GITHUB_PUSH_WITHOUT_BEFORE = "0000000000000000000000000000000000000000";
const LOCAL_BASE_REFS = ["origin/main", "main", "origin/master", "master"];
const THEME_ENTRY = "packages/themes/src/theme.css";
const ALPHA_EXTENSION = "com.kamod.color-alpha";

export class DesignManifestError extends Error {
  constructor(messages) {
    super(messages.join("\n"));
    this.name = "DesignManifestError";
    this.errors = messages;
  }
}

export const repoRoot = () => path.resolve(here, "..");

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

const pretty = (value) => `${JSON.stringify(sortKeys(value), null, 2)}\n`;

const sortKeys = (value) => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const sorted = {};
    for (const key of Object.keys(value).sort()) sorted[key] = sortKeys(value[key]);
    return sorted;
  }
  return value;
};

const quotedValues = (type) =>
  typeof type === "string" ? [...type.matchAll(/"([^"]+)"/g)].map((match) => match[1]) : [];

const stripLiteral = (value) => {
  if (typeof value !== "string") return value ?? null;
  const quoted = /^"(.*)"$/.exec(value);
  if (quoted) return quoted[1];
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
};

export const gitRevision = (root) => {
  try {
    return execSync("git rev-parse HEAD", {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
};

const expandImports = (file, seen = new Set()) => {
  const full = path.resolve(file);
  if (seen.has(full)) return "";
  seen.add(full);
  const directory = path.dirname(full);
  const text = cssTextOverlay?.get(full) ?? readFileSync(full, "utf8");
  return text.replace(
    /@import\s+(?:"([^"]+)"|'([^']+)')\s*;/g,
    (match, doubleQuoted, singleQuoted) => {
      const spec = doubleQuoted || singleQuoted;
      if (/^(?:https?:)?\/\//.test(spec)) return match;
      return expandImports(path.resolve(directory, spec), seen);
    },
  );
};

const matchingBrace = (text, open) => {
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    if (text[index] === "{") depth += 1;
    else if (text[index] === "}") {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return text.length - 1;
};

const skipAtRule = (text, start) => {
  let index = start;
  let depth = 0;
  for (; index < text.length; index += 1) {
    const char = text[index];
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return index + 1;
    } else if (char === ";" && depth === 0) return index + 1;
  }
  return index;
};

const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "");

const recordDeclaration = (properties, raw) => {
  const text = raw.trim();
  if (!text.startsWith("--")) return;
  const split = text.indexOf(":");
  if (split === -1) return;
  const name = text.slice(0, split).trim();
  const value = text
    .slice(split + 1)
    .trim()
    .replace(/\s*!important\s*$/, "")
    .trim();
  if (!/^--[A-Za-z0-9-]+$/.test(name) || value.length === 0) return;
  properties.set(name, value);
};

const parseDeclarations = (body) => {
  const properties = new Map();
  const text = stripComments(body);
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "{") depth += 1;
    else if (char === "}") depth = Math.max(0, depth - 1);
    else if (char === ";" && depth === 0) {
      recordDeclaration(properties, text.slice(start, index));
      start = index + 1;
    }
  }
  if (depth === 0) recordDeclaration(properties, text.slice(start));
  return properties;
};

/** Rules in theme.css import order. Brand and mode come from the generated comments. */
export const parseThemeRules = (css) => {
  const rules = [];
  let index = 0;
  let pendingBrand = null;
  let pendingMode = null;
  while (index < css.length) {
    while (index < css.length && /\s/.test(css[index])) index += 1;
    if (index >= css.length) break;
    if (css.startsWith("/*", index)) {
      const end = css.indexOf("*/", index + 2);
      const body = css.slice(index + 2, end === -1 ? css.length : end);
      const brand = /brand:\s*([a-z0-9-]+)/.exec(body);
      const mode = /mode:\s*([a-z0-9-]+)/.exec(body);
      if (brand) pendingBrand = brand[1];
      if (mode) pendingMode = mode[1];
      index = end === -1 ? css.length : end + 2;
      continue;
    }
    if (css[index] === "@") {
      index = skipAtRule(css, index);
      pendingBrand = null;
      pendingMode = null;
      continue;
    }
    const open = css.indexOf("{", index);
    if (open === -1) break;
    const close = matchingBrace(css, open);
    rules.push({
      order: rules.length,
      brand: pendingBrand,
      mode: pendingMode,
      selector: css.slice(index, open).trim(),
      properties: parseDeclarations(css.slice(open + 1, close)),
    });
    pendingBrand = null;
    pendingMode = null;
    index = close + 1;
  }
  return rules;
};

const selectorList = (selector) => {
  const parts = [];
  let current = "";
  let inAttribute = false;
  for (const char of selector) {
    if (char === "[") inAttribute = true;
    else if (char === "]") inAttribute = false;
    if (char === "," && !inAttribute) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
};

const hasCombinator = (selector) => {
  let inAttribute = false;
  for (const char of selector) {
    if (char === "[") inAttribute = true;
    else if (char === "]") inAttribute = false;
    else if (!inAttribute && (char === " " || char === ">" || char === "+" || char === "~"))
      return true;
  }
  return false;
};

const specificity = (selector) => {
  const pseudos = selector.match(/:(?!:)[A-Za-z-]+(?:\([^)]*\))?/g) ?? [];
  const classes = selector.match(/\.[A-Za-z_-][\w-]*/g) ?? [];
  const attributes = selector.match(/\[[^\]]+\]/g) ?? [];
  return pseudos.length + classes.length + attributes.length;
};

const matchesSelector = (selector, context) => {
  if (hasCombinator(selector) || selector.includes(":root")) return false;
  const leftovers = selector
    .replace(/:root\b/g, "")
    .replace(/\.dark\b/g, "")
    .replace(/\[data-theme-scope\]/g, "")
    .replace(/\[data-theme="[^"]+"\]/g, "")
    .trim();
  if (leftovers.length > 0) return false;
  if (selector.includes(".dark") && !context.dark) return false;
  if (selector.includes("[data-theme-scope]") && !context.scope) return false;
  const theme = /\[data-theme="([^"]+)"\]/.exec(selector);
  if (theme && theme[1] !== context.theme) return false;
  return selector.includes(".dark") || selector.includes("[data-theme-scope]") || theme !== null;
};

const matchRule = (rule, context) => {
  let best = null;
  for (const selector of selectorList(rule.selector)) {
    if (!matchesSelector(selector, context)) continue;
    const score = specificity(selector);
    if (!best || score > best.specificity) best = { specificity: score, selector };
  }
  return best;
};

const winningDeclaration = (rules, cssName, context) => {
  let best = null;
  for (const rule of rules) {
    if (!rule.properties.has(cssName)) continue;
    const match = matchRule(rule, context);
    if (!match) continue;
    const candidate = {
      ...match,
      order: rule.order,
      brand: rule.brand,
      mode: rule.mode,
      value: rule.properties.get(cssName),
    };
    if (
      !best ||
      candidate.specificity > best.specificity ||
      (candidate.specificity === best.specificity && candidate.order > best.order)
    ) {
      best = candidate;
    }
  }
  return best;
};

const tokenRecord = (combos, brand, mode, tokenPath) => {
  const token = combos.get(`${brand}/${mode}`)?.get(tokenPath);
  if (!token) return null;
  const resolved = resolveToken(tokenPath, combos.get(`${brand}/${mode}`), []);
  return {
    alias: aliasOf(token.value),
    source: `packages/themes/tokens/${token.file}`,
    extension: token.alpha === undefined ? null : { [ALPHA_EXTENSION]: token.alpha },
    resolved: resolved?.value ?? null,
  };
};

const contextsFrom = (manifest) => {
  const contexts = [];
  for (const [brand, modes] of Object.entries(manifest.combinations)) {
    for (const mode of Object.keys(modes)) {
      contexts.push({
        brand,
        mode,
        dark: mode === "dark",
        theme: brand,
        scope: true,
      });
    }
  }
  return contexts;
};

const loadTokens = async () => {
  const { manifest, cssNames } = await loadManifest();
  const tokensRoot = path.resolve(here, "../packages/themes/tokens");
  const combos = new Map();
  for (const [brand, modes] of Object.entries(manifest.combinations)) {
    for (const [mode, files] of Object.entries(modes)) {
      const documents = files.map((file) => ({
        file,
        data: overlaidTokenFile(file) ?? readJson(path.join(tokensRoot, file)),
      }));
      const merged = mergeTokenDocuments(documents);
      combos.set(`${brand}/${mode}`, validateTokens({ ...merged, cssNames }));
    }
  }
  return { manifest, cssNames, combos };
};

const axisDefinition = (component, axis, recipeFile) => {
  const prop = component?.props.find((item) => item.name === axis);
  const fromApi = prop ? quotedValues(prop.type) : [];
  if (fromApi.length > 0) {
    return {
      name: axis,
      source: "api",
      values: fromApi,
      default: stripLiteral(prop.default),
    };
  }
  const recipe = recipeVariants(recipeFile);
  const fromRecipe = quotedValues(recipe.unions.get(axis));
  if (fromRecipe.length === 0) {
    throw new DesignManifestError([`/variants/axes/${axis}: fehlt in der API und im Rezept`]);
  }
  return {
    name: axis,
    source: "recipe",
    values: fromRecipe,
    default: stripLiteral(recipe.defaults.get(axis) ?? null),
  };
};

const resolveBinding = (binding, rules, cssNames, combos, contexts) => {
  const cssName = cssNames.get(binding.token) ?? null;
  return contexts.map((context) => {
    const own = tokenRecord(combos, context.brand, context.mode, binding.token);
    const winner = cssName ? winningDeclaration(rules, cssName, context) : null;
    const definedHere = Boolean(
      winner && winner.brand === context.brand && winner.mode === context.mode,
    );
    let status = "notApplicable";
    if (definedHere) status = "defined";
    else if (winner) status = "inherited";
    else if (own) status = "defined";
    const tokenSource =
      status === "inherited" && winner?.brand && winner?.mode
        ? tokenRecord(combos, winner.brand, winner.mode, binding.token)
        : own;
    return {
      brand: context.brand,
      mode: context.mode,
      status,
      cssName,
      cssValue: winner?.value ?? null,
      cssEmitted: Boolean(winner),
      alias: tokenSource?.alias ?? null,
      source: tokenSource?.source ?? null,
      extension: tokenSource?.extension ?? null,
      inheritedFrom:
        status === "inherited"
          ? { brand: winner.brand, mode: winner.mode, selector: winner.selector }
          : null,
    };
  });
};

const publicSurface = (manifest) => {
  const ids = new Set();
  const variants = new Set();
  for (const family of manifest.families ?? []) {
    ids.add(family.id);
    for (const part of family.parts ?? []) ids.add(part.id);
    for (const axis of family.variants ?? []) {
      for (const value of axis.values ?? []) variants.add(`${family.id}.${axis.name}=${value}`);
    }
  }
  return { ids, variants };
};

export const compatibilityDiff = (previous, next) => {
  const before = publicSurface(previous);
  const after = publicSurface(next);
  return {
    removedIds: [...before.ids].filter((id) => !after.ids.has(id)),
    removedVariants: [...before.variants].filter((value) => !after.variants.has(value)),
    schemaVersionBumped: (next.schemaVersion ?? 0) > (previous.schemaVersion ?? 0),
  };
};

export const compatibilityMessages = (previous, next) => {
  const diff = compatibilityDiff(previous, next);
  if (
    (diff.removedIds.length > 0 || diff.removedVariants.length > 0) &&
    !diff.schemaVersionBumped
  ) {
    const removed = [
      ...diff.removedIds.map((id) => `ID ${id}`),
      ...diff.removedVariants.map((value) => `Variante ${value}`),
    ];
    return [
      `inkompatibel ohne schemaVersion-Erhöhung: ${removed.join(", ")}. Entfernte öffentliche IDs und Variantenwerte erhöhen schemaVersion.`,
    ];
  }
  return [];
};

const gitDetail = (error) => `${error.stderr ?? ""}`.trim();

const gitOutput = (root, args) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

const localBaseRevision = (root) => {
  for (const ref of LOCAL_BASE_REFS) {
    try {
      gitOutput(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    } catch {
      continue;
    }
    try {
      return { revision: gitOutput(root, ["merge-base", "HEAD", ref]).trim() };
    } catch (error) {
      const detail = gitDetail(error);
      return {
        error: `Basisrevision nicht bestimmbar: merge-base HEAD ${ref} fehlgeschlagen${detail ? `: ${detail}` : ""}.`,
      };
    }
  }
  return {
    error: `Basisrevision nicht bestimmbar: ${BASE_REVISION_ENV} fehlt und weder main noch master ist erreichbar.`,
  };
};

// Pull request: DESIGN_MANIFEST_BASE is pull_request.base.sha.
// Push: github.event.before. Forty zeros mean the ref has no parent and the manifest is introduced.
// Local, variable empty: merge-base with origin/main, main, origin/master, or master.
// An explicit revision that Git cannot resolve is an error. A resolved commit without the artifact is an introduction.
export const resolveBaseRevision = (root, explicit = process.env[BASE_REVISION_ENV]) => {
  const revision = typeof explicit === "string" ? explicit.trim() : "";
  if (revision === "") return localBaseRevision(root);
  if (revision === GITHUB_PUSH_WITHOUT_BEFORE) return { introduction: true };
  return { revision };
};

export const readManifestAtRevision = (root, revision) => {
  let commit;
  try {
    commit = gitOutput(root, ["rev-parse", "--verify", `${revision}^{commit}`]).trim();
  } catch (error) {
    const detail = gitDetail(error);
    return {
      error: `Basisrevision ${revision} ist nicht erreichbar${detail ? `: ${detail}` : ""}.`,
    };
  }
  const spec = `${commit}:${ARTIFACT}`;
  let listed;
  try {
    listed = gitOutput(root, ["ls-tree", "-r", "--name-only", commit, "--", ARTIFACT]);
  } catch (error) {
    const detail = gitDetail(error);
    return {
      error: `Basisrevision ${revision}: ${ARTIFACT} konnte nicht gelesen werden${detail ? `: ${detail}` : ""}.`,
    };
  }
  if (!listed.split("\n").includes(ARTIFACT)) return { absent: true, revision: commit };
  let text;
  try {
    text = gitOutput(root, ["show", spec]);
  } catch (error) {
    const detail = gitDetail(error);
    return {
      error: `Basisrevision ${revision}: ${ARTIFACT} konnte nicht gelesen werden${detail ? `: ${detail}` : ""}.`,
    };
  }
  try {
    return { manifest: JSON.parse(text), revision: commit };
  } catch (error) {
    return { error: `Basisrevision ${revision}: ${ARTIFACT} ist kein JSON: ${error.message}.` };
  }
};

export const compatibilityAgainstBase = (root, nextManifest, explicit) => {
  const base = resolveBaseRevision(root, explicit);
  if (base.error) return [base.error];
  if (base.introduction) return [];
  const previous = readManifestAtRevision(root, base.revision);
  if (previous.error) return [previous.error];
  if (previous.absent) return [];
  return compatibilityMessages(previous.manifest, nextManifest);
};

export const buildDesignManifest = async (root = repoRoot(), contracts = null) => {
  const familiesIn = contracts ?? checkPilotContracts(root);
  const errors = [];
  const { manifest: tokenManifest, cssNames, combos } = await loadTokens();
  const rules = parseThemeRules(expandImports(path.join(root, THEME_ENTRY)));
  const contexts = contextsFrom(tokenManifest);
  const api = buildComponentApiManifest(path.join(root, "packages/core"));
  const seenIds = new Map();
  const families = familiesIn.map((contract, familyIndex) => {
    const entry = api.exports.find((item) => item.export === contract.api.subpath);
    if (!entry)
      errors.push(
        `/families/${familyIndex}/api/subpath: ${contract.api.subpath} fehlt in der Komponenten-API`,
      );
    const rootComponent = entry?.components.find((item) => item.name === contract.api.export);
    if (entry && !rootComponent) {
      errors.push(
        `/families/${familyIndex}/api/export: ${contract.api.export} fehlt in ${entry.specifier}`,
      );
    }
    for (const [partIndex, part] of contract.parts.entries()) {
      const previous = seenIds.get(part.id);
      if (previous)
        errors.push(
          `/families/${familyIndex}/parts/${partIndex}/id: ${part.id} ist doppelt (${previous})`,
        );
      else seenIds.set(part.id, contract.id);
      if (entry && !entry.components.some((item) => item.name === part.export)) {
        errors.push(
          `/families/${familyIndex}/parts/${partIndex}/export: ${part.export} fehlt in ${entry.specifier}`,
        );
      }
    }
    const recipeFile = path.join(root, contract.recipe.file);
    const variants = [];
    for (const axis of contract.variants.axes) {
      try {
        variants.push(axisDefinition(rootComponent, axis, recipeFile));
      } catch (error) {
        errors.push(error.message);
      }
    }
    const bindings = contract.bindings.map((binding, bindingIndex) => {
      const known =
        cssNames.has(binding.token) ||
        [...combos.values()].some((tokens) => tokens.has(binding.token));
      if (!known) {
        errors.push(
          `/families/${familyIndex}/bindings/${bindingIndex}/token: unbekannter Tokenpfad ${binding.token}`,
        );
      }
      for (const [key, value] of Object.entries(binding.when ?? {})) {
        if (key === "state") continue;
        const axis = variants.find((item) => item.name === key);
        if (axis && !axis.values.includes(value)) {
          errors.push(
            `/families/${familyIndex}/bindings/${bindingIndex}/when/${key}: ungültiger Wert ${JSON.stringify(value)}`,
          );
        }
      }
      return {
        ...binding,
        resolutions: known ? resolveBinding(binding, rules, cssNames, combos, contexts) : [],
      };
    });
    return {
      id: contract.id,
      apiEnforced: contract.apiEnforced ?? true,
      api: {
        package: contract.api.package,
        subpath: contract.api.subpath,
        specifier: entry?.specifier ?? `${contract.api.package}/${contract.api.subpath.slice(2)}`,
        export: contract.api.export,
      },
      recipe: contract.recipe,
      parts: contract.parts,
      publicProps: contract.publicProps,
      domAttributes: contract.domAttributes,
      cssStates: contract.cssStates,
      designNames: contract.designNames,
      internalFlags: contract.internalFlags ?? [],
      variants,
      states: contract.states,
      relations: contract.relations ?? [],
      accessibility: contract.accessibility,
      semantics: contract.semantics ?? [],
      bindings,
    };
  });
  if (errors.length > 0) throw new DesignManifestError(errors);

  const ui = readJson(path.join(root, "packages/core/package.json"));
  const themes = readJson(path.join(root, "packages/themes/package.json"));
  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    packages: {
      [ui.name]: ui.version,
      [themes.name]: themes.version,
    },
    cssEntry: THEME_ENTRY,
    contexts: contexts.map(({ brand, mode, dark, scope }) => ({ brand, mode, dark, scope })),
    families,
  };
  const text = pretty({
    ...manifest,
    sourceHash: createHash("sha256").update(pretty(manifest)).digest("hex"),
  });
  return { text, manifest: JSON.parse(text), revision: gitRevision(root) };
};

export const checkDesignManifest = async (root = repoRoot(), options = {}) => {
  const { text, manifest } = await buildDesignManifest(root);
  const messages = [];
  const artifact = path.join(root, ARTIFACT);
  let current = artifactTextOverlay;
  if (current === null) {
    try {
      current = readFileSync(artifact, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      current = null;
    }
  }
  if (current === null) messages.push(`fehlend: ${ARTIFACT}`);
  else if (current !== text) messages.push(`veraltet: ${ARTIFACT}`);
  const explicit = Object.hasOwn(options, "baseRevision")
    ? options.baseRevision
    : process.env[BASE_REVISION_ENV];
  messages.push(...compatibilityAgainstBase(root, manifest, explicit));
  return messages;
};

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const command = process.argv[2];
  try {
    if (command === "build") {
      const { text, revision } = await buildDesignManifest();
      writeFileSync(path.join(repoRoot(), ARTIFACT), text);
      console.log(`geschrieben: ${ARTIFACT}`);
      console.log(`revision: ${revision ?? "unbekannt"}`);
    } else if (command === "check") {
      const messages = await checkDesignManifest();
      if (messages.length > 0) {
        console.error(messages.join("\n"));
        process.exitCode = 1;
      }
    } else {
      throw new DesignManifestError(["Verwendung: node scripts/design-manifest.mjs build|check"]);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
