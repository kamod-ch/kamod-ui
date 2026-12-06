const SCHEMA_ID = /^[a-z][a-z0-9-]*$/;

const storedId = (value) => (typeof value === "string" && SCHEMA_ID.test(value) ? value : null);

const hashSuffix = (toolId) => {
  let hash = 2166136261;
  const text = String(toolId);
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
};

export const schemaIdFromTool = (toolId) => {
  if (typeof toolId === "string" && SCHEMA_ID.test(toolId)) return toolId;
  const body = String(toolId ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "x")
    .replace(/^x+|x+$/g, "");
  const candidate = body && /^[a-z]/.test(body) ? body : `n${body || "node"}`;
  return SCHEMA_ID.test(candidate) ? candidate : "nnode";
};

const claim = (base, toolId, used) => {
  if (!used.has(base) && SCHEMA_ID.test(base)) return base;
  const suffix = hashSuffix(toolId);
  let candidate = `${base}x${suffix}`;
  let extra = 2;
  while (used.has(candidate) || !SCHEMA_ID.test(candidate)) {
    candidate = `${base}x${suffix}x${extra}`;
    extra += 1;
  }
  return candidate;
};

// A stored Kamod id is used only when it is schema-valid and unique in the
// selection. Component copies share that id and fall back to the tool id.
export const assignSchemaIds = (records) => {
  const counts = new Map();
  for (const record of records) {
    const stored = storedId(record.storedId);
    if (!stored) continue;
    counts.set(stored, (counts.get(stored) ?? 0) + 1);
  }
  const used = new Set();
  const chosen = records.map((record) => {
    const stored = storedId(record.storedId);
    if (!stored || counts.get(stored) !== 1) return null;
    used.add(stored);
    return stored;
  });
  return chosen.map((id, index) => {
    if (id) return id;
    const next = claim(schemaIdFromTool(records[index].toolId), records[index].toolId, used);
    used.add(next);
    return next;
  });
};

const rewriteValue = (value, map) => {
  if (Array.isArray(value)) return value.map((item) => rewriteValue(item, map));
  if (value && typeof value === "object") {
    if (typeof value.$ref === "string")
      return { ...value, $ref: map.get(value.$ref) ?? value.$ref };
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, rewriteValue(item, map)]),
    );
  }
  return value;
};

export const normalizeInstance = (instance) => {
  const map = new Map(instance.nodes.map((node, index) => [node.id, `n${index + 1}`]));
  return {
    ...instance,
    root: map.get(instance.root),
    nodes: instance.nodes.map((node) => {
      const next = rewriteValue(node, map);
      next.id = map.get(node.id);
      if (node.parent) next.parent = map.get(node.parent);
      else delete next.parent;
      if (node.children) next.children = node.children.map((id) => map.get(id));
      return next;
    }),
  };
};
