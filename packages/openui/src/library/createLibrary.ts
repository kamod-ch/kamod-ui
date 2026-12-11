import {
  type ComponentGroup,
  createLibrary,
  type DefinedComponent,
  type Library,
} from "@openuidev/react-lang";
import {
  accordionComponent,
  alertComponent,
  badgeComponent,
  buttonComponent,
  cardComponent,
  checkboxComponent,
  dividerComponent,
  fieldComponent,
  formComponent,
  gridComponent,
  headingComponent,
  inlineComponent,
  inputComponent,
  linkComponent,
  progressComponent,
  selectComponent,
  skeletonComponent,
  stackComponent,
  submitButtonComponent,
  switchComponent,
  tabsComponent,
  textareaComponent,
  textComponent,
} from "../components/index.js";
import {
  type KamodOpenUISecurityPolicy,
  type ResolvedSecurityPolicy,
  resolveSecurityPolicy,
} from "../security/limits.js";
import type { NavigationPolicy } from "../security/navigation.js";

type SchemaNode = {
  def: { type: string; element?: SchemaNode; options?: SchemaNode[] };
  unwrap?: () => SchemaNode;
};

/**
 * Open the Stack child list after every component module has finished.
 * Tabs already imports Layout, so Layout cannot import Tabs while its schema is created.
 * The installed parser accepts any element in a `$ref` / `anyOf` slot and then resolves
 * the call by catalog name. This union is the public allow-list in the schema and prompt.
 * Grid keeps a separate union, so these children are not also allowed inside Grid.
 */
function widenStackChildren(): void {
  let current = stackComponent.props.shape.children as unknown as SchemaNode;
  while (
    current.def.type === "default" ||
    current.def.type === "optional" ||
    current.def.type === "nullable"
  ) {
    if (!current.unwrap) throw new Error("Stack children wrapper cannot be unwrapped.");
    current = current.unwrap();
  }
  const element = current.def.element;
  if (current.def.type !== "array" || !element || element.def.type !== "union") {
    throw new Error("Stack children schema is not a union of components.");
  }
  const options = element.def.options as SchemaNode[] | undefined;
  if (!options) throw new Error("Stack children union has no options.");
  for (const extra of [gridComponent, formComponent, tabsComponent]) {
    const ref = extra.ref as unknown as SchemaNode;
    if (!options.includes(ref)) options.push(ref);
  }
}

export type KamodOpenUIComponentKey =
  | "stack"
  | "inline"
  | "grid"
  | "card"
  | "heading"
  | "text"
  | "divider"
  | "alert"
  | "badge"
  | "progress"
  | "skeleton"
  | "button"
  | "link"
  | "tabs"
  | "accordion"
  | "form"
  | "field"
  | "input"
  | "textarea"
  | "select"
  | "checkbox"
  | "switch"
  | "submitButton";

// OpenUI's DefinedComponent default props type is Record<string, unknown>; cast for the registry map.
const ALL_COMPONENTS: Record<KamodOpenUIComponentKey, DefinedComponent<any>> = {
  stack: stackComponent,
  inline: inlineComponent,
  grid: gridComponent,
  card: cardComponent,
  heading: headingComponent,
  text: textComponent,
  divider: dividerComponent,
  alert: alertComponent,
  badge: badgeComponent,
  progress: progressComponent,
  skeleton: skeletonComponent,
  button: buttonComponent,
  link: linkComponent,
  tabs: tabsComponent,
  accordion: accordionComponent,
  form: formComponent,
  field: fieldComponent,
  input: inputComponent,
  textarea: textareaComponent,
  select: selectComponent,
  checkbox: checkboxComponent,
  switch: switchComponent,
  submitButton: submitButtonComponent,
};

export type KamodOpenUIConfig = {
  /**
   * `false` leaves a component out. `true` and omitted both register it.
   * The default library stays unchanged.
   */
  components?: Partial<Record<KamodOpenUIComponentKey, boolean>>;
  security?: KamodOpenUISecurityPolicy;
  navigation?: NavigationPolicy;
  root?: string;
  extend?: DefinedComponent<any>[];
};

const COMPONENT_GROUPS: {
  name: string;
  components: KamodOpenUIComponentKey[];
  note?: (present: ReadonlySet<string>) => string | undefined;
}[] = [
  {
    name: "Layout",
    components: ["stack", "inline", "grid", "card"],
    note: (present) =>
      present.has("Stack")
        ? "Prefer Stack for vertical sections. Avoid deep nesting beyond a few levels."
        : undefined,
  },
  {
    name: "Content",
    components: ["heading", "text", "divider"],
  },
  {
    name: "Feedback",
    components: ["alert", "badge", "progress", "skeleton"],
  },
  {
    name: "Actions",
    components: ["button", "link", "tabs", "accordion"],
  },
  {
    name: "Forms",
    components: [
      "form",
      "field",
      "input",
      "textarea",
      "select",
      "checkbox",
      "switch",
      "submitButton",
    ],
    note: (present) => {
      if (!present.has("Form")) return undefined;
      const submit = present.has("SubmitButton") ? " and a SubmitButton" : "";
      return `Use Form with named fields${submit}. No custom validators or regex.`;
    },
  },
];

export type KamodOpenUILibrary = Library & {
  security: ResolvedSecurityPolicy;
  navigation: NavigationPolicy;
};

function selectComponents(config: KamodOpenUIConfig = {}): DefinedComponent<any>[] {
  const flags = config.components;
  return (Object.keys(ALL_COMPONENTS) as KamodOpenUIComponentKey[])
    .filter((key) => flags?.[key] !== false)
    .map((key) => ALL_COMPONENTS[key]);
}

function assertExtendNames(
  selected: DefinedComponent<any>[],
  extended: DefinedComponent<any>[],
): void {
  const registered = new Set(selected.map((component) => component.name));
  const seen = new Set<string>();
  for (const component of extended) {
    if (registered.has(component.name)) {
      throw new Error(
        `extend component "${component.name}" collides with a registered component of the same name. Disable that component or rename the extension.`,
      );
    }
    if (seen.has(component.name)) {
      throw new Error(
        `extend contains more than one component named "${component.name}". Component names must be unique.`,
      );
    }
    seen.add(component.name);
  }
}

function assertRoot(root: string, names: string[], usedDefault: boolean): void {
  if (names.includes(root)) return;
  const available = names.length > 0 ? names.join(", ") : "(none)";
  const hint = usedDefault
    ? ' The default root is "Stack". Pass root as one of the available components.'
    : "";
  throw new Error(
    `Invalid root "${root}". Pick a registered component as root. Available components: ${available}.${hint}`,
  );
}

function groupsFor(names: ReadonlySet<string>): ComponentGroup[] {
  const groups: ComponentGroup[] = [];
  for (const definition of COMPONENT_GROUPS) {
    const components = definition.components
      .map((key) => ALL_COMPONENTS[key].name)
      .filter((name) => names.has(name));
    if (components.length === 0) continue;
    const note = definition.note?.(new Set(components));
    groups.push({
      name: definition.name,
      components,
      ...(note ? { notes: [note] } : {}),
    });
  }
  return groups;
}

/**
 * Create a Kamod OpenUI library. Does not mutate the default library.
 */
export function createKamodOpenUILibrary(config: KamodOpenUIConfig = {}): KamodOpenUILibrary {
  widenStackChildren();
  const selected = selectComponents(config);
  const extended = config.extend ?? [];
  assertExtendNames(selected, extended);
  const components = extended.length > 0 ? [...selected, ...extended] : selected;
  const names = components.map((component) => component.name);
  const root = config.root ?? "Stack";
  assertRoot(root, names, config.root === undefined);
  const library = createLibrary({
    components,
    root,
    componentGroups: groupsFor(new Set(names)),
  }) as KamodOpenUILibrary;

  library.security = resolveSecurityPolicy(config.security);
  library.navigation = config.navigation ?? { allowExternal: false };

  return library;
}

/** Default secure Kamod OpenUI library with the full MVP component set. */
export const kamodOpenUILibrary = createKamodOpenUILibrary();

export { ALL_COMPONENTS };
