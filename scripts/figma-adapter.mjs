import { readFileSync } from "node:fs";
import path from "node:path";
import {
  aliasOf,
  formatResolvedCss,
  mergeTokenDocuments,
  resolveToken,
} from "../packages/themes/scripts/tokens/build-tokens.mjs";
import { repoRoot } from "./design-manifest.mjs";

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

const figmaName = (tokenPath) => tokenPath.replaceAll(".", "/");

const resolvedType = (token, resolved) => {
  if (token.$type !== "color") return "STRING";
  if (aliasOf(token.$value)) return "COLOR";
  if (resolved.value?.colorSpace === "srgb") return "COLOR";
  return "STRING";
};

const srgbColor = (value, alpha) => ({
  r: value.components[0],
  g: value.components[1],
  b: value.components[2],
  a: alpha ?? 1,
});

const modeValue = (token, resolved) => {
  const alias = aliasOf(token.$value);
  const alpha = token.$extensions?.[ALPHA];
  if (alias && alpha !== undefined && alpha !== 0 && alpha !== 1) {
    return {
      color: { type: "VARIABLE_ALIAS", id: null },
      opacity: Math.round(alpha * 100),
    };
  }
  if (alias) return { type: "VARIABLE_ALIAS", id: null };
  if (resolved.value?.colorSpace === "srgb" && token.$type === "color") {
    return srgbColor(resolved.value, alpha);
  }
  return formatResolvedCss(resolved);
};

export const buildFigmaVariables = (root = repoRoot()) => {
  const tokensRoot = path.join(root, "packages/themes/tokens");
  const manifest = readJson(path.join(tokensRoot, "manifest.json"));
  const modes = [];
  for (const [brand, brandModes] of Object.entries(manifest.combinations)) {
    for (const mode of Object.keys(brandModes)) modes.push(`${brand}/${mode}`);
  }
  const byName = new Map();
  const sidecar = {};
  for (const [brand, brandModes] of Object.entries(manifest.combinations)) {
    for (const [mode, members] of Object.entries(brandModes)) {
      const modeName = `${brand}/${mode}`;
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
      for (const [tokenPath, token] of tokens) {
        const raw = token;
        const resolved = resolveToken(tokenPath, tokens, []);
        const name = figmaName(tokenPath);
        const entry = byName.get(name) ?? {
          action: "CREATE",
          id: null,
          name,
          variableCollectionId: null,
          resolvedType: resolvedType(
            { $type: raw.type, $value: raw.value, $extensions: { [ALPHA]: raw.alpha } },
            resolved,
          ),
        };
        byName.set(name, entry);
        const sourceToken = {
          $type: raw.type,
          $value: raw.value,
          $extensions: raw.alpha === undefined ? undefined : { [ALPHA]: raw.alpha },
        };
        sidecar[`${modeName}/${tokenPath}`] = {
          source: `packages/themes/tokens/${raw.file}`,
          alias: aliasOf(raw.value),
          colorSpace: resolved.value?.colorSpace ?? null,
          [ALPHA]: raw.alpha ?? null,
          visible: formatResolvedCss(resolved),
        };
        entry.valuesByMode = entry.valuesByMode ?? {};
        entry.valuesByMode[modeName] = modeValue(sourceToken, resolved);
      }
    }
  }
  const variables = [...byName.values()];
  const variableModeValues = [];
  for (const variable of variables) {
    for (const [modeName, value] of Object.entries(variable.valuesByMode ?? {})) {
      variableModeValues.push({
        variableId: null,
        variableName: variable.name,
        modeId: null,
        modeName,
        value,
      });
    }
  }
  return {
    access: {
      rest: "GET/POST /v1/files/:file_key/variables",
      restAudience: "Enterprise, full members",
      executed: false,
      fileKey: null,
    },
    variableCollections: [{ action: "CREATE", id: null, name: "Kamod", initialModeId: null }],
    variableModes: modes.map((name) => ({
      action: "CREATE",
      id: null,
      name,
      variableCollectionId: null,
    })),
    variables,
    variableModeValues,
    sidecar,
  };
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
  const byShape = new Map();
  const nodes = [];
  const visit = (shape, parentId, indexes) => {
    const pointer = shapePath(indexes);
    const data = shape.sharedPluginData?.kamod ?? {};
    const component = pluginValue(data, "component");
    if (typeof component !== "string") {
      fail(`${pointer}/sharedPluginData/kamod/component`, "fehlende Zuordnung");
    } else if (!component.startsWith("native.") && !mapping.components?.[component]) {
      fail(`${pointer}/sharedPluginData/kamod/component`, `unbekannte Komponente ${component}`);
    }
    if (shape.componentId && !mapping.components?.[component]?.componentKey) {
      fail(`${pointer}/componentId`, `fehlende Zuordnung für ${shape.componentId}`);
    }
    const props = {};
    for (const [name, property] of Object.entries(shape.componentProperties ?? {})) {
      const axis = mapping.properties?.[name];
      if (!axis) {
        fail(`${pointer}/componentProperties/${name}`, "unbekannte Eigenschaft");
        continue;
      }
      props[axis] = property.value;
    }
    const extra = pluginValue(data, "props");
    if (extra && typeof extra === "object") Object.assign(props, extra);
    const id = shape.name;
    const node = { id, component };
    if (parentId) node.parent = parentId;
    const className = pluginValue(data, "className");
    if (typeof className === "string") node.className = className;
    const element = pluginValue(data, "element");
    if (element !== undefined) node.element = element;
    if (typeof shape.characters === "string") node.text = shape.characters;
    if (Object.keys(props).length > 0) node.props = props;
    node.refs = {
      for: pluginValue(data, "for"),
      describedBy: pluginValue(data, "describedBy"),
    };
    if (Array.isArray(shape.children) && shape.children.length > 0) {
      node.children = shape.children.map((child) => child.name);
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
  return {
    instance: {
      $schema: "../../../../../core/src/design/instance.schema.json",
      id: "release-note",
      exportName: "ReleaseNoteCard",
      root: nodes[0]?.id,
      nodes,
    },
    errors,
  };
};

export const readFigmaMapping = (root = repoRoot()) =>
  readJson(path.join(root, "packages/core/src/design/figma-mapping.json"));
