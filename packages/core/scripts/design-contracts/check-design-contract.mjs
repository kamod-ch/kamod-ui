import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const PILOT_CONTRACTS = [
  "packages/core/src/components/button/design-contract.json",
  "packages/core/src/components/input/design-contract.json",
  "packages/core/src/components/badge/design-contract.json",
  "packages/core/src/components/card/design-contract.json",
  "packages/core/src/components/textarea/design-contract.json",
];

const SCHEMA_FILE = "packages/core/src/design/design-contract.schema.json";
const PILOT_IDS = ["kamod.button", "kamod.input", "kamod.badge", "kamod.card", "kamod.textarea"];

export class DesignContractError extends Error {
  constructor(errors) {
    super(errors.join("\n"));
    this.name = "DesignContractError";
    this.errors = errors;
  }
}

export const repoRoot = () => path.resolve(here, "../../../..");

const jsonType = (value) => {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
};

const resolveRef = (root, ref) => {
  if (!ref.startsWith("#/")) return undefined;
  return ref
    .slice(2)
    .split("/")
    .reduce((node, part) => node?.[part.replaceAll("~1", "/").replaceAll("~0", "~")], root);
};

const validate = (schema, value, pointer, root, errors) => {
  if (schema.$ref) {
    const target = resolveRef(root, schema.$ref);
    if (!target) {
      errors.push(`${pointer}: unaufgelöstes $ref ${schema.$ref}`);
      return;
    }
    validate(target, value, pointer, root, errors);
    return;
  }

  if (schema.type) {
    const expected = Array.isArray(schema.type) ? schema.type : [schema.type];
    const actual = jsonType(value);
    if (!expected.includes(actual)) {
      errors.push(`${pointer}: erwartet ${expected.join(" oder ")}, erhalten ${actual}`);
      return;
    }
  }

  if (Object.hasOwn(schema, "const") && value !== schema.const) {
    errors.push(`${pointer}: erwartet ${JSON.stringify(schema.const)}`);
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${pointer}: unerlaubter Wert ${JSON.stringify(value)}`);
  }
  if (typeof value === "string" && schema.pattern && !new RegExp(schema.pattern).test(value)) {
    errors.push(`${pointer}: entspricht nicht ${schema.pattern}`);
  }
  if (
    typeof value === "string" &&
    schema.minLength !== undefined &&
    value.length < schema.minLength
  ) {
    errors.push(`${pointer}: ist zu kurz`);
  }
  if (Array.isArray(value) && schema.minItems !== undefined && value.length < schema.minItems) {
    errors.push(`${pointer}: braucht mindestens ${schema.minItems} Einträge`);
  }

  if (schema.type === "object" && value && !Array.isArray(value)) {
    for (const key of schema.required ?? []) {
      if (!Object.hasOwn(value, key)) errors.push(`${pointer}/${key}: fehlt`);
    }
    for (const [key, child] of Object.entries(value)) {
      const propertySchema = schema.properties?.[key];
      if (propertySchema) validate(propertySchema, child, `${pointer}/${key}`, root, errors);
      else if (schema.additionalProperties === false) {
        errors.push(`${pointer}/${key}: ist nicht erlaubt`);
      }
    }
  }

  if (schema.type === "array" && Array.isArray(value) && schema.items) {
    value.forEach((item, index) =>
      validate(schema.items, item, `${pointer}/${index}`, root, errors),
    );
  }
};

const pushWhenState = (errors, when, pointer, stateIds) => {
  if (when?.state && !stateIds.has(when.state)) {
    errors.push(`${pointer}/state: unbekannter Zustand ${JSON.stringify(when.state)}`);
  }
};

export const schemaErrors = (contract, schema) => {
  const errors = [];
  validate(schema, contract, "", schema, errors);
  return errors;
};

export const semanticErrors = (contract) => {
  const errors = [];
  const stateIds = new Set();
  for (const [index, state] of (contract.states ?? []).entries()) {
    if (stateIds.has(state.id)) errors.push(`/states/${index}/id: ist doppelt`);
    stateIds.add(state.id);
    if (state.kind === "css" && !state.css) errors.push(`/states/${index}/css: fehlt`);
    if (state.kind === "attribute" && !state.attribute) {
      errors.push(`/states/${index}/attribute: fehlt`);
    }
    if (state.kind === "size" && !state.sizes) errors.push(`/states/${index}/sizes: fehlt`);
  }

  const partIds = new Set();
  for (const [index, part] of (contract.parts ?? []).entries()) {
    if (partIds.has(part.id)) errors.push(`/parts/${index}/id: ist doppelt`);
    partIds.add(part.id);
    for (const [parentIndex, parent] of (part.parents ?? []).entries()) {
      if (parent === part.id)
        errors.push(`/parts/${index}/parents/${parentIndex}: zeigt auf sich selbst`);
    }
  }
  for (const [index, part] of (contract.parts ?? []).entries()) {
    for (const [parentIndex, parent] of (part.parents ?? []).entries()) {
      if (!partIds.has(parent)) {
        errors.push(
          `/parts/${index}/parents/${parentIndex}: unbekannter Teil ${JSON.stringify(parent)}`,
        );
      }
    }
  }
  if (contract.id && !partIds.has(contract.id)) {
    errors.push(`/id: ${contract.id} ist keinem Teil zugeordnet`);
  }

  const publicProps = new Set(contract.publicProps ?? []);
  const designNames = new Set(contract.designNames ?? []);
  for (const [index, axis] of (contract.variants?.axes ?? []).entries()) {
    if (!publicProps.has(axis)) errors.push(`/variants/axes/${index}: ist keine öffentliche Prop`);
    if (!designNames.has(axis)) errors.push(`/variants/axes/${index}: ist kein Designname`);
  }
  for (const [index, flag] of (contract.internalFlags ?? []).entries()) {
    if (publicProps.has(flag))
      errors.push(`/internalFlags/${index}: ist als öffentliche Prop genannt`);
    if ((contract.variants?.axes ?? []).includes(flag)) {
      errors.push(`/internalFlags/${index}: ist als Variantenachse genannt`);
    }
    if (!designNames.has(flag)) errors.push(`/internalFlags/${index}: ist kein Designname`);
  }

  const multipleParts = (contract.parts ?? []).length > 1;
  for (const [index, binding] of (contract.bindings ?? []).entries()) {
    if (multipleParts && !binding.part) errors.push(`/bindings/${index}/part: fehlt`);
    if (binding.part && !partIds.has(binding.part)) {
      errors.push(`/bindings/${index}/part: unbekannter Teil ${JSON.stringify(binding.part)}`);
    }
    pushWhenState(errors, binding.when, `/bindings/${index}/when`, stateIds);
  }

  const relationIds = new Set();
  for (const [index, relation] of (contract.relations ?? []).entries()) {
    if (relationIds.has(relation.id)) errors.push(`/relations/${index}/id: ist doppelt`);
    relationIds.add(relation.id);
    pushWhenState(errors, relation.when, `/relations/${index}/when`, stateIds);
  }
  for (const [index, rule] of (contract.accessibility ?? []).entries()) {
    if (rule.relation && !relationIds.has(rule.relation)) {
      errors.push(
        `/accessibility/${index}/relation: unbekannte Beziehung ${JSON.stringify(rule.relation)}`,
      );
    }
    pushWhenState(errors, rule.when, `/accessibility/${index}/when`, stateIds);
  }
  return errors;
};

const readSource = (file) => readFileSync(file, "utf8");

export const sourceErrors = (contract, root, relativeFile) => {
  const errors = [];
  const file = path.join(root, relativeFile);
  const schemaPath = path.join(root, SCHEMA_FILE);
  if (contract.$schema) {
    const declared = path.resolve(path.dirname(file), contract.$schema);
    if (realpathSync(declared) !== realpathSync(schemaPath)) {
      errors.push("/$schema: zeigt nicht auf design-contract.schema.json");
    }
  }
  const recipeFile = path.join(root, contract.recipe.file);
  const recipeSource = readSource(recipeFile);
  if (!recipeSource.includes(`export const ${contract.recipe.export}`)) {
    errors.push(
      `/recipe/export: ${contract.recipe.export} ist in ${contract.recipe.file} nicht exportiert`,
    );
  }
  const indexSource = readSource(path.join(path.dirname(recipeFile), "index.ts"));
  for (const [index, part] of contract.parts.entries()) {
    if (!indexSource.includes(part.export)) {
      errors.push(`/parts/${index}/export: ${part.export} fehlt in index.ts`);
    }
  }
  for (const [index, flag] of (contract.internalFlags ?? []).entries()) {
    if (!recipeSource.includes(flag)) {
      errors.push(`/internalFlags/${index}: ${flag} kommt im Rezept nicht vor`);
    }
  }
  return errors;
};

export const checkDesignContract = (contract, schema) => {
  const errors = [...schemaErrors(contract, schema), ...semanticErrors(contract)];
  if (errors.length > 0) throw new DesignContractError(errors);
  return contract;
};

export const loadSchema = (root = repoRoot()) =>
  JSON.parse(readFileSync(path.join(root, SCHEMA_FILE), "utf8"));

export const checkPilotContracts = (root = repoRoot()) => {
  const schema = loadSchema(root);
  const contracts = PILOT_CONTRACTS.map((relative) => {
    const contract = JSON.parse(readFileSync(path.join(root, relative), "utf8"));
    const errors = [
      ...schemaErrors(contract, schema),
      ...semanticErrors(contract),
      ...sourceErrors(contract, root, relative),
    ].map((error) => `${relative} ${error}`);
    if (errors.length > 0) throw new DesignContractError(errors);
    return contract;
  });

  const seen = new Set();
  const duplicates = [];
  for (const contract of contracts) {
    if (seen.has(contract.id)) duplicates.push(`/id: ${contract.id} ist doppelt`);
    seen.add(contract.id);
  }
  for (const id of PILOT_IDS) {
    if (!seen.has(id)) duplicates.push(`/id: ${id} fehlt`);
  }
  if (duplicates.length > 0) throw new DesignContractError(duplicates);
  return contracts;
};

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    checkPilotContracts();
    console.log(`Design contracts match ${PILOT_CONTRACTS.length} pilot families.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
