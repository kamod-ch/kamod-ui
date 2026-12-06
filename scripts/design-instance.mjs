import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { ARTIFACT as MANIFEST_FILE, repoRoot } from "./design-manifest.mjs";

export const formatGenerated = (source, root) => {
  const file = path.join(root, "packages/docs/scripts/.instance-scratch/ReleaseNoteCard.tsx");
  mkdirSync(path.dirname(file), { recursive: true });
  try {
    writeFileSync(file, source);
    execSync(`pnpm exec oxfmt ${JSON.stringify(file)}`, { cwd: root, stdio: "ignore" });
    return readFileSync(file, "utf8");
  } finally {
    rmSync(path.dirname(file), { recursive: true, force: true });
  }
};

export const INSTANCE_FILE = "packages/docs/src/docs/guides/token-pilot/release-note.instance.json";
export const GENERATED_FILE = "packages/docs/src/docs/guides/token-pilot/ReleaseNoteCard.tsx";
const SCHEMA_FILE = "packages/core/src/design/instance.schema.json";

const NATIVE = {
  "native.layout": { tag: "div" },
  "native.label": { tag: "label", props: new Set(["for"]) },
  "native.text": { tag: "p", props: new Set(["role"]) },
};

const PASSTHROUGH = new Set([
  "id",
  "defaultValue",
  "aria-invalid",
  "aria-describedby",
  "aria-label",
  "aria-labelledby",
  "role",
]);

export class DesignInstanceError extends Error {
  constructor(messages) {
    super([].concat(messages).join("\n"));
    this.name = "DesignInstanceError";
    this.errors = [].concat(messages);
  }
}

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

const isRef = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length === 1 &&
  typeof value.$ref === "string";

const partIndex = (manifest) => {
  const parts = new Map();
  for (const family of manifest.families ?? []) {
    for (const part of family.parts ?? []) parts.set(part.id, { family, part });
  }
  return parts;
};

const idName = (nodeId) => `${nodeId.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())}Id`;

let compiledSchema;

const instanceSchema = () => {
  if (!compiledSchema) {
    const document = JSON.parse(readFileSync(path.join(repoRoot(), SCHEMA_FILE), "utf8"));
    compiledSchema = z.fromJSONSchema(document);
  }
  return compiledSchema;
};

const pointerOf = (segments) => (segments.length === 0 ? "/" : `/${segments.join("/")}`);

const describeIssue = (issue) => {
  if (issue.code === "invalid_type") {
    if (issue.message?.includes("received undefined")) return "fehlt";
    if (issue.expected === "array") return "ist kein Array";
    if (issue.expected === "object") return "ist kein Objekt";
    if (issue.expected === "string") return "ist kein Text";
    if (issue.expected === "number") return "ist keine Zahl";
    if (issue.expected === "boolean") return "ist kein Wahrheitswert";
    return "hat den falschen Typ";
  }
  if (issue.code === "invalid_format") return `entspricht nicht dem Muster ${issue.pattern}`;
  if (issue.code === "invalid_value") return "ist kein erlaubter Wert";
  if (issue.code === "too_small") return "ist zu kurz";
  return issue.message;
};

const structuralErrors = (instance) => {
  const result = instanceSchema().safeParse(instance);
  if (result.success) return [];
  return result.error.issues.flatMap((issue) => {
    if (issue.path.length === 0 && issue.code === "invalid_type") {
      return ["/: Instanzdokument ist kein Objekt"];
    }
    if (issue.code === "unrecognized_keys") {
      return issue.keys.map((key) => `${pointerOf([...issue.path, key])}: ist nicht erlaubt`);
    }
    return [`${pointerOf(issue.path)}: ${describeIssue(issue)}`];
  });
};

export const validateInstance = (instance, manifest, { schemaPath, instancePath } = {}) => {
  const errors = structuralErrors(instance);
  const fail = (pointer, message) => errors.push(`${pointer}: ${message}`);
  if (!instance || typeof instance !== "object" || Array.isArray(instance)) return errors;
  if (schemaPath && instance.$schema && instancePath) {
    const declared = path.resolve(path.dirname(instancePath), instance.$schema);
    if (path.resolve(declared) !== path.resolve(schemaPath)) {
      fail("/$schema", "zeigt nicht auf instance.schema.json");
    }
  }
  if (!Array.isArray(instance.nodes)) return errors;

  const nodes = new Map();
  for (const [index, node] of instance.nodes.entries()) {
    const pointer = `/nodes/${node?.id ?? index}`;
    if (!node || typeof node !== "object" || Array.isArray(node)) continue;
    if (typeof node.id !== "string" || typeof node.component !== "string") continue;
    if (nodes.has(node.id)) fail(`${pointer}/id`, `${node.id} ist doppelt`);
    else nodes.set(node.id, node);
    if (node.props !== undefined) {
      if (!node.props || typeof node.props !== "object" || Array.isArray(node.props)) {
        fail(`${pointer}/props`, "ist kein Objekt");
      } else {
        for (const [name, value] of Object.entries(node.props)) {
          const ok =
            typeof value === "string" ||
            typeof value === "boolean" ||
            typeof value === "number" ||
            isRef(value);
          if (!ok)
            fail(`${pointer}/props/${name}`, "ist kein Text, Wahrheitswert, Zahl oder Verweis");
        }
      }
    }
  }

  const parts = partIndex(manifest);
  const root = nodes.get(instance.root);
  if (!root) fail("/root", `unbekannter Knoten ${instance.root}`);
  else if (root.parent) fail(`/nodes/${root.id}/parent`, "die Wurzel hat keinen Elternknoten");

  for (const node of nodes.values()) {
    const pointer = `/nodes/${node.id}`;
    const native = NATIVE[node.component];
    const resolved = native ? null : parts.get(node.component);
    if (!native && !resolved)
      fail(`${pointer}/component`, `unbekannte Komponente ${node.component}`);
    if (
      node.element !== undefined &&
      !(native && node.component === "native.text" && node.element === "p")
    ) {
      fail(`${pointer}/element`, "ist nur p auf native.text");
    }
    if (node.className !== undefined && !native)
      fail(`${pointer}/className`, "gilt für native Hilfselemente");
    if (node.id !== instance.root) {
      if (!node.parent) fail(`${pointer}/parent`, "fehlt");
      else if (!nodes.has(node.parent))
        fail(`${pointer}/parent`, `unbekannter Knoten ${node.parent}`);
    }
    if (resolved && node.parent && nodes.has(node.parent)) {
      const parent = nodes.get(node.parent);
      const expected = resolved.part.parents ?? [];
      if (expected.length > 0 && !expected.includes(parent.component)) {
        fail(`${pointer}/parent`, `${node.component} erwartet ${expected.join(" oder ")}`);
      }
    }
    for (const [name, value] of Object.entries(node.props ?? {})) {
      const propPointer = `${pointer}/props/${name}`;
      if (isRef(value)) {
        if (!nodes.has(value.$ref))
          fail(`${propPointer}/$ref`, `unbekannte Referenz ${value.$ref}`);
        if (value.$ref === node.id) fail(`${propPointer}/$ref`, "zeigt auf sich selbst");
      }
      if (native) {
        const allowed = native.props ?? new Set();
        if (!allowed.has(name)) fail(propPointer, "ist für dieses Hilfselement nicht erlaubt");
        continue;
      }
      if (!resolved) continue;
      const axes = new Map((resolved.family.variants ?? []).map((axis) => [axis.name, axis]));
      const allowed = new Set([...(resolved.family.publicProps ?? []), ...PASSTHROUGH]);
      if (!allowed.has(name)) fail(propPointer, "ist keine öffentliche Prop");
      else if (
        axes.has(name) &&
        typeof value === "string" &&
        !axes.get(name).values.includes(value)
      ) {
        fail(propPointer, `ungültiger Wert ${JSON.stringify(value)}`);
      }
    }
    for (const [index, childId] of (Array.isArray(node.children) ? node.children : []).entries()) {
      const child = nodes.get(childId);
      if (!child) fail(`${pointer}/children/${index}`, `unbekannter Knoten ${childId}`);
      else if (child.parent !== node.id) {
        fail(`/nodes/${childId}/parent`, `die Kinderliste von ${node.id} enthält ${childId}`);
      }
    }
  }

  for (const node of nodes.values()) {
    if (!node.parent) continue;
    const parent = nodes.get(node.parent);
    if (parent && Array.isArray(parent.children) && !parent.children.includes(node.id)) {
      fail(`/nodes/${node.id}/parent`, `${node.parent} führt ${node.id} nicht als Kind`);
    }
  }

  if (root) {
    const seen = new Set();
    const visit = (node, stack) => {
      if (stack.includes(node.id)) {
        fail(`/nodes/${node.id}`, "bildet einen Zyklus");
        return;
      }
      seen.add(node.id);
      for (const childId of Array.isArray(node.children) ? node.children : []) {
        const child = nodes.get(childId);
        if (child) visit(child, [...stack, node.id]);
      }
    };
    visit(root, []);
    for (const node of nodes.values()) {
      if (!seen.has(node.id)) fail(`/nodes/${node.id}`, "ist vom Wurzelknoten nicht erreichbar");
    }
  }
  return errors;
};

const jsStringExpression = (value) => `{${JSON.stringify(value)}}`;

const attributeNeedsExpression = (value) => /["&\\\n\r\u2028\u2029]/.test(value);

const textNeedsExpression = (value) => /["'(){}<>&\\\n\r\u2028\u2029]/.test(value);

const formatStringAttribute = (name, value) =>
  `${name}=${attributeNeedsExpression(value) ? jsStringExpression(value) : JSON.stringify(value)}`;

const textExpression = (text) => (textNeedsExpression(text) ? jsStringExpression(text) : text);

const formatProp = (name, value) => {
  if (isRef(value)) return `${name}={${idName(value.$ref)}}`;
  if (typeof value === "string") return formatStringAttribute(name, value);
  if (typeof value === "number") return `${name}={${value}}`;
  if (value === true) return name;
  return `${name}={false}`;
};

const referencedIds = (nodes) => {
  const ids = new Set();
  for (const node of nodes.values()) {
    for (const value of Object.values(node.props ?? {})) {
      if (isRef(value)) ids.add(value.$ref);
    }
  }
  return ids;
};

const emitNode = (node, nodes, parts, depth) => {
  const native = NATIVE[node.component];
  const tag = native ? (node.element ?? native.tag) : parts.get(node.component).part.export;
  const props = [];
  if (referencedIds(nodes).has(node.id)) props.push(`id={${idName(node.id)}}`);
  if (node.className) props.push(formatStringAttribute("class", node.className));
  for (const [name, value] of Object.entries(node.props ?? {})) props.push(formatProp(name, value));
  const pad = "  ".repeat(depth);
  const open = props.length > 0 ? `${tag} ${props.join(" ")}` : tag;
  const children = [];
  if (node.text !== undefined) children.push(textExpression(node.text));
  for (const childId of node.children ?? [])
    children.push(emitNode(nodes.get(childId), nodes, parts, depth + 1));
  if (children.length === 0) return `${pad}<${open} />`;
  if (children.length === 1 && node.text !== undefined && !(node.children ?? []).length) {
    return `${pad}<${open}>${children[0]}</${tag}>`;
  }
  return `${pad}<${open}>\n${children.map((child) => (child.startsWith(" ") || child.startsWith("<") || child.startsWith("{") ? child : `${"  ".repeat(depth + 1)}${child}`)).join("\n")}\n${pad}</${tag}>`;
};

export const renderInstance = (instance, manifest, options) => {
  const errors = validateInstance(instance, manifest, options);
  if (errors.length > 0) throw new DesignInstanceError(errors);
  const nodes = new Map(instance.nodes.map((node) => [node.id, node]));
  const parts = partIndex(manifest);
  const refs = [...referencedIds(nodes)];
  const imports = [
    ...new Set(
      instance.nodes.flatMap((node) => {
        const resolved = parts.get(node.component);
        return resolved ? [resolved.part.export] : [];
      }),
    ),
  ].sort();
  const lines = [
    `/* Generated from ${options?.sourceName ?? "release-note.instance.json"} by scripts/design-instance.mjs. Do not edit. */`,
    `import { ${imports.join(", ")} } from "@kamod-ch/ui";`,
  ];
  if (refs.length > 0) lines.push('import { useId } from "preact/hooks";');
  lines.push("", `export function ${instance.exportName}() {`);
  if (refs.length > 0) {
    lines.push("  const instanceId = useId();");
    for (const id of refs) lines.push(`  const ${idName(id)} = \`\${instanceId}-${id}\`;`);
  }
  lines.push("  return (", emitNode(nodes.get(instance.root), nodes, parts, 2), "  );", "}", "");
  return lines.join("\n");
};

export const buildDesignInstance = (root = repoRoot()) => {
  const instancePath = path.join(root, INSTANCE_FILE);
  const instance = readJson(instancePath);
  const manifest = readJson(path.join(root, MANIFEST_FILE));
  const text = formatGenerated(
    renderInstance(instance, manifest, {
      schemaPath: path.join(root, SCHEMA_FILE),
      instancePath,
    }),
    root,
  );
  return { text, instance, manifest };
};

export const checkDesignInstance = (root = repoRoot()) => {
  const { text } = buildDesignInstance(root);
  const file = path.join(root, GENERATED_FILE);
  let current = null;
  try {
    current = readFileSync(file, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (current === null) return [`fehlend: ${GENERATED_FILE}`];
  if (current !== text) return [`veraltet: ${GENERATED_FILE}`];
  return [];
};

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const command = process.argv[2];
  try {
    if (command === "build") {
      const { text } = buildDesignInstance();
      writeFileSync(path.join(repoRoot(), GENERATED_FILE), text);
      console.log(`geschrieben: ${GENERATED_FILE}`);
    } else if (command === "check") {
      const messages = checkDesignInstance();
      if (messages.length > 0) {
        console.error(messages.join("\n"));
        process.exitCode = 1;
      }
    } else {
      throw new DesignInstanceError(["Verwendung: node scripts/design-instance.mjs build|check"]);
    }
  } catch (error) {
    if (isMain) {
      console.error(error.message);
      process.exitCode = 1;
    } else throw error;
  }
}
