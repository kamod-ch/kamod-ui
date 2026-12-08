import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";
import {
  aliasOf,
  formatResolvedCss,
  mergeTokenDocuments,
  resolveToken,
} from "../packages/themes/scripts/tokens/build-tokens.mjs";
import { ARTIFACT, repoRoot } from "./design-manifest.mjs";
import { assignSchemaIds } from "./instance-ids.mjs";

const ALPHA = "com.kamod.color-alpha";
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

const isToken = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value) && "$value" in value;

const penpotLiteral = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value?.hex) return value.hex;
  if (value?.colorSpace === "oklch") return `oklch(${value.components.join(" ")})`;
  if (typeof value?.value === "number" && typeof value.unit === "string") {
    return `${value.value}${value.unit}`;
  }
  return null;
};

const stripToken = (token) => {
  const next = { $type: token.$type, $value: penpotLiteral(token.$value) ?? token.$value };
  if (token.$description) next.$description = token.$description;
  return next;
};

const walkTokens = (node, prefix, visit) => {
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    const tokenPath = [...prefix, key].join(".");
    if (isToken(value)) visit(tokenPath, value);
    else if (value && typeof value === "object") walkTokens(value, [...prefix, key], visit);
  }
};

const lossyTree = (node) => {
  const copy = {};
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    copy[key] = isToken(value) ? stripToken(value) : lossyTree(value);
  }
  return copy;
};

export const buildPenpotTokens = (root = repoRoot()) => {
  const tokensRoot = path.join(root, "packages/themes/tokens");
  const manifest = readJson(path.join(tokensRoot, "manifest.json"));
  const files = [
    ...new Set(
      Object.values(manifest.combinations).flatMap((modes) => Object.values(modes).flat()),
    ),
  ];
  const sets = {};
  const trace = [];
  for (const file of files) {
    const data = readJson(path.join(tokensRoot, file));
    const setName = file.replace(/\.json$/, "");
    sets[setName] = lossyTree(data);
    walkTokens(data, [], (tokenPath, token) => {
      const alpha =
        typeof token.$extensions?.[ALPHA] === "number" ? token.$extensions[ALPHA] : null;
      const valueAlpha = typeof token.$value?.alpha === "number" ? token.$value.alpha : null;
      const alias = aliasOf(token.$value);
      if (alpha === null && valueAlpha === null && !alias) return;
      trace.push({
        path: tokenPath,
        source: `packages/themes/tokens/${file}`,
        alias,
        [ALPHA]: alpha,
        valueAlpha,
      });
    });
  }
  const themes = [];
  for (const [brand, modes] of Object.entries(manifest.combinations)) {
    for (const [mode, members] of Object.entries(modes)) {
      const selectedTokenSets = {};
      for (const file of members) selectedTokenSets[file.replace(/\.json$/, "")] = "enabled";
      themes.push({ name: `${brand}/${mode}`, selectedTokenSets });
    }
  }
  const document = {
    ...sets,
    $themes: themes,
    $metadata: {
      tokenSetOrder: files.map((file) => file.replace(/\.json$/, "")),
      activeThemes: [themes[0]?.name].filter(Boolean),
      activeSets: files.map((file) => file.replace(/\.json$/, "")),
    },
  };
  const visible = {};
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
      const resolved = resolveToken("button.hover-background", tokens, []);
      visible[`${brand}/${mode}`] = {
        alias: aliasOf(tokens.get("button.hover-background")?.value),
        [ALPHA]: tokens.get("button.hover-background")?.alpha ?? null,
        css: formatResolvedCss(resolved),
      };
    }
  }
  return { document, trace, visible };
};

const crc = (buffer) => crc32(buffer) >>> 0;

const zipStore = (files) => {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, text] of files) {
    const data = Buffer.from(text);
    const nameBytes = Buffer.from(name);
    const compressed = deflateRawSync(data);
    const local = Buffer.alloc(30 + nameBytes.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc(data), 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    nameBytes.copy(local, 30);
    parts.push(local, compressed);
    const entry = Buffer.alloc(46 + nameBytes.length);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(crc(data), 16);
    entry.writeUInt32LE(compressed.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(nameBytes.length, 28);
    entry.writeUInt32LE(offset, 42);
    nameBytes.copy(entry, 46);
    central.push(entry);
    offset += local.length + compressed.length;
  }
  const centralOffset = offset;
  const centralSize = central.reduce((sum, entry) => sum + entry.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(centralOffset, 16);
  return Buffer.concat([...parts, ...central, end]);
};

export const penpotTokenZip = (document) => {
  const files = [];
  for (const [name, value] of Object.entries(document)) {
    if (name === "$themes" || name === "$metadata") continue;
    files.push([`${name}.json`, `${JSON.stringify(value, null, 2)}\n`]);
  }
  files.push(["$themes.json", `${JSON.stringify(document.$themes, null, 2)}\n`]);
  files.push(["$metadata.json", `${JSON.stringify(document.$metadata, null, 2)}\n`]);
  return zipStore(files);
};

const pluginValue = (data, key) => {
  const value = data?.[key];
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
};

const shapePath = (indexes) =>
  `/selection/0${indexes.map((index) => `/children/${index}`).join("")}`;

export const selectionToInstance = (snapshot, mapping) => {
  const errors = [];
  const fail = (pointer, message) => errors.push(`${pointer}: ${message}`);
  const selected = snapshot?.selection?.[0];
  if (!selected) fail("/selection", "keine Auswahl");
  const records = [];
  const collect = (shape, indexes) => {
    const pointer = shapePath(indexes);
    if (typeof shape?.id !== "string" || records.some((record) => record.toolId === shape.id)) {
      fail(`${pointer}/id`, "Werkzeugidentität fehlt oder ist doppelt");
    }
    records.push({
      shape,
      toolId: typeof shape?.id === "string" ? shape.id : pointer,
      storedId: pluginValue(shape?.pluginData, "kamod.id"),
    });
    for (const [index, child] of (shape?.children ?? []).entries()) {
      collect(child, [...indexes, index]);
    }
  };
  if (selected) collect(selected, []);
  const schemaIds = assignSchemaIds(records);
  const idByShape = new Map(records.map((record, index) => [record.shape, schemaIds[index]]));
  const byShape = new Map();
  const nodes = [];
  const visit = (shape, parentId, indexes) => {
    const pointer = shapePath(indexes);
    const data = shape.pluginData ?? {};
    const component = pluginValue(data, "kamod.component");
    if (typeof component !== "string") {
      fail(`${pointer}/pluginData/kamod.component`, "fehlende Zuordnung");
    } else if (!component.startsWith("native.") && !mapping.components?.[component]) {
      fail(`${pointer}/pluginData/kamod.component`, `unbekannte Komponente ${component}`);
    }
    if (shape.componentId && !mapping.components?.[component]?.penpotComponentId) {
      fail(`${pointer}/componentId`, `fehlende Zuordnung für ${shape.componentId}`);
    }
    const id = idByShape.get(shape);
    const node = { id, component };
    if (parentId) node.parent = parentId;
    const variant = pluginValue(data, "kamod.variant");
    const props = { ...pluginValue(data, "kamod.props") };
    if (variant && typeof variant === "object") Object.assign(props, variant);
    const className = pluginValue(data, "kamod.className");
    if (typeof className === "string") node.className = className;
    const element = pluginValue(data, "kamod.element");
    if (element !== undefined) node.element = element;
    if (typeof shape.characters === "string") node.text = shape.characters;
    if (Object.keys(props).length > 0) node.props = props;
    const refFor = pluginValue(data, "kamod.for");
    const describedBy = pluginValue(data, "kamod.describedBy");
    node.refs = { for: refFor, describedBy };
    if (Array.isArray(shape.children) && shape.children.length > 0) {
      node.children = shape.children.map((child) => idByShape.get(child));
    }
    nodes.push(node);
    byShape.set(shape.id, node);
    for (const [index, child] of (shape.children ?? []).entries()) {
      visit(child, id, [...indexes, index]);
    }
  };
  if (selected) visit(selected, null, []);
  for (const node of nodes) {
    const { refs } = node;
    delete node.refs;
    if (!node.props) node.props = {};
    if (refs?.for) {
      const target = byShape.get(refs.for);
      if (!target) fail(`/nodes/${node.id}/props/for/$ref`, `unbekannte Referenz ${refs.for}`);
      else node.props.for = { $ref: target.id };
    }
    if (refs?.describedBy) {
      const target = byShape.get(refs.describedBy);
      if (!target) {
        fail(
          `/nodes/${node.id}/props/aria-describedby/$ref`,
          `unbekannte Referenz ${refs.describedBy}`,
        );
      } else node.props["aria-describedby"] = { $ref: target.id };
    }
    if (Object.keys(node.props).length === 0) delete node.props;
  }
  const instance = {
    $schema: "../../../../../core/src/design/instance.schema.json",
    id: "release-note",
    exportName: "ReleaseNoteCard",
    root: nodes[0]?.id,
    nodes,
  };
  return { instance, errors };
};

export const readPenpotMapping = (root = repoRoot()) =>
  readJson(path.join(root, "packages/core/src/design/penpot-mapping.json"));

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

const usage = () => {
  throw new Error(
    "Verwendung: node scripts/penpot-adapter.mjs export <verzeichnis> | instance <auswahl.json> <datei.tsx>",
  );
};

if (isMain) {
  const [command, source, target] = process.argv.slice(2);
  try {
    if (command === "export" && source && !target) {
      const directory = path.resolve(source);
      mkdirSync(directory, { recursive: true });
      const built = buildPenpotTokens();
      const jsonFile = path.join(directory, "penpot-tokens.json");
      const zipFile = path.join(directory, "penpot-tokens.zip");
      const traceFile = path.join(directory, "penpot-trace.json");
      writeFileSync(jsonFile, `${JSON.stringify(built.document, null, 2)}\n`);
      writeFileSync(zipFile, penpotTokenZip(built.document));
      writeFileSync(
        traceFile,
        `${JSON.stringify({ trace: built.trace, visible: built.visible }, null, 2)}\n`,
      );
      console.log(`geschrieben: ${jsonFile}`);
      console.log(`geschrieben: ${zipFile}`);
      console.log(`geschrieben: ${traceFile}`);
    } else if (command === "instance" && source && target) {
      const snapshot = JSON.parse(readFileSync(path.resolve(source), "utf8"));
      const { instance, errors } = selectionToInstance(snapshot, readPenpotMapping());
      if (errors.length > 0) throw new Error(errors.join("\n"));
      const { formatGenerated, renderInstance } = await import("./design-instance.mjs");
      const root = repoRoot();
      const out = path.resolve(target);
      const schemaPath = path.join(root, "packages/core/src/design/instance.schema.json");
      instance.$schema = path.relative(path.dirname(out), schemaPath);
      const text = formatGenerated(
        renderInstance(instance, readJson(path.join(root, ARTIFACT)), {
          schemaPath,
          instancePath: out,
        }),
        root,
      );
      writeFileSync(out, text);
      console.log(`geschrieben: ${out}`);
    } else usage();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
