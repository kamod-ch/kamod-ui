import { defineComponent } from "@openuidev/react-lang";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { basicPreset } from "../presets/basic";
import { formsPreset } from "../presets/forms";
import {
  createKamodOpenUILibrary,
  type KamodOpenUILibrary,
  kamodOpenUILibrary,
} from "./createLibrary";

const duplicateButton = defineComponent({
  name: "Button",
  description: "Duplicate button used only to detect a name collision.",
  props: z.object({ label: z.string() }),
  component: () => null,
});

const widget = (name: string) =>
  defineComponent({
    name,
    description: "Custom widget.",
    props: z.object({ label: z.string() }),
    component: () => null,
  });

function expectGroupsMatch(library: KamodOpenUILibrary) {
  const names = new Set(Object.keys(library.components));
  expect(library.root && names.has(library.root)).toBe(true);
  for (const group of library.componentGroups ?? []) {
    expect(group.components.length).toBeGreaterThan(0);
    for (const name of group.components) expect(names.has(name)).toBe(true);
  }
}

describe("library registry", () => {
  it("keeps the default library intact when a custom library is created", () => {
    const button = kamodOpenUILibrary.components.Button;
    const formGroup = kamodOpenUILibrary.componentGroups?.find((group) => group.name === "Forms");
    createKamodOpenUILibrary({
      components: { form: false, stack: false, button: false },
      root: "Card",
      extend: [widget("Widget")],
    });
    expect(kamodOpenUILibrary.components.Button).toBe(button);
    expect(kamodOpenUILibrary.components.Form).toBeDefined();
    expect(kamodOpenUILibrary.components.Stack).toBeDefined();
    expect(formGroup?.components).toContain("Form");
  });

  it("treats omitted and true as enabled, and false as disabled", () => {
    const library = createKamodOpenUILibrary({
      components: { button: true, form: false, progress: false },
    });
    expect(library.components.Button).toBeDefined();
    expect(library.components.Stack).toBeDefined();
    expect(library.components.Form).toBeUndefined();
    expect(library.components.Progress).toBeUndefined();
  });

  it("lists only registered components in each preset group", () => {
    expectGroupsMatch(kamodOpenUILibrary);
    expectGroupsMatch(basicPreset);
    expectGroupsMatch(formsPreset);
    expect(basicPreset.componentGroups?.some((group) => group.name === "Forms")).toBe(false);
    expect(
      formsPreset.componentGroups?.find((group) => group.name === "Feedback")?.components,
    ).not.toContain("Progress");
    expect(formsPreset.root).toBe("Form");
    expect(basicPreset.root).toBe("Stack");
  });

  it("names the invalid root and the components that are available", () => {
    expect(() => createKamodOpenUILibrary({ components: { stack: false } })).toThrow(
      /Invalid root "Stack"[\s\S]*Available components:[\s\S]*Card[\s\S]*default root is "Stack"/,
    );
    expect(() => createKamodOpenUILibrary({ components: { form: false }, root: "Form" })).toThrow(
      /Invalid root "Form"[\s\S]*Available components:/,
    );
    expect(kamodOpenUILibrary.components.Stack).toBeDefined();
  });

  it("reports colliding extend names", () => {
    const button = kamodOpenUILibrary.components.Button;
    expect(() => createKamodOpenUILibrary({ extend: [duplicateButton] })).toThrow(
      /extend component "Button" collides/,
    );
    expect(() =>
      createKamodOpenUILibrary({
        components: { button: false },
        extend: [widget("Widget"), widget("Widget")],
      }),
    ).toThrow(/extend contains more than one component named "Widget"/);
    expect(kamodOpenUILibrary.components.Button).toBe(button);
  });

  it("accepts an extension once the built-in name is disabled", () => {
    const library = createKamodOpenUILibrary({
      components: { button: false },
      extend: [duplicateButton],
    });
    expect(library.components.Button).toBe(duplicateButton);
    expect(kamodOpenUILibrary.components.Button).not.toBe(duplicateButton);
  });
});
