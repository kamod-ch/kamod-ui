import { createParser } from "@openuidev/react-lang";
import { cleanup, render } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import {
  CONTACT_FORM_LANG,
  SETTINGS_UI_LANG,
  SIMPLE_CARD_LANG,
  STATUS_CARD_LANG,
} from "../examples/fixtures";
import {
  createKamodOpenUILibrary,
  type KamodOpenUIComponentKey,
  type KamodOpenUILibrary,
  kamodOpenUILibrary,
} from "../library/createLibrary";
import { basicPreset } from "../presets/basic";
import { formsPreset } from "../presets/forms";
import { KamodOpenUIRenderer } from "../renderer/KamodOpenUIRenderer";
import { createKamodOpenUISystemPrompt } from "./index";

const COMPONENT_KEYS: KamodOpenUIComponentKey[] = [
  "stack",
  "inline",
  "grid",
  "card",
  "heading",
  "text",
  "divider",
  "alert",
  "badge",
  "progress",
  "skeleton",
  "button",
  "link",
  "tabs",
  "accordion",
  "form",
  "field",
  "input",
  "textarea",
  "select",
  "checkbox",
  "switch",
  "submitButton",
];

function libraryWith(enabled: KamodOpenUIComponentKey[], root: string): KamodOpenUILibrary {
  const components = Object.fromEntries(
    COMPONENT_KEYS.map((key) => [key, enabled.includes(key)]),
  ) as Partial<Record<KamodOpenUIComponentKey, boolean>>;
  return createKamodOpenUILibrary({ components, root });
}

const FORM_NOTE = "No custom validators or regex.";
const CSS_RULE = "Do not use free-form className, style, or arbitrary CSS.";

function count(haystack: string, needle: string): number {
  let found = 0;
  let from = 0;
  while (from <= haystack.length) {
    const index = haystack.indexOf(needle, from);
    if (index === -1) return found;
    found += 1;
    from = index + needle.length;
  }
  return found;
}

function expectParsesAndRenders(library: KamodOpenUILibrary, lang: string, text: string) {
  cleanup();
  const result = createParser(library.toJSONSchema(), library.root).parse(lang);
  expect(result.meta.errors).toEqual([]);
  expect(result.root?.typeName).toBe(library.root);
  const view = render(<KamodOpenUIRenderer content={lang} library={library} />);
  expect(view.getByText(text)).toBeTruthy();
}

describe("system prompts", () => {
  const presets = {
    default: kamodOpenUILibrary,
    basic: basicPreset,
    forms: formsPreset,
  };
  const prompts = {
    default: createKamodOpenUISystemPrompt({ library: presets.default, includeExamples: true }),
    basic: createKamodOpenUISystemPrompt({ library: presets.basic, includeExamples: true }),
    forms: createKamodOpenUISystemPrompt({ library: presets.forms, includeExamples: true }),
  };

  it("matches examples to each preset root and component set", () => {
    expect(prompts.default).toContain(STATUS_CARD_LANG);
    expect(prompts.default).not.toContain(CONTACT_FORM_LANG);
    expect(prompts.default).not.toContain(SIMPLE_CARD_LANG);
    expect(prompts.basic).toContain(STATUS_CARD_LANG);
    expect(prompts.basic).not.toContain('Form("');
    expect(prompts.basic).not.toContain(CONTACT_FORM_LANG);
    expect(prompts.basic).not.toContain("### Forms");
    expect(prompts.forms).toContain(CONTACT_FORM_LANG);
    expect(prompts.forms).not.toContain("Progress(");
    expect(prompts.forms).not.toContain(STATUS_CARD_LANG);

    expectParsesAndRenders(presets.default, STATUS_CARD_LANG, "Healthy");
    expectParsesAndRenders(presets.basic, STATUS_CARD_LANG, "All systems go");
    expectParsesAndRenders(presets.forms, CONTACT_FORM_LANG, "Send message");
  });

  it("gives a small custom library only instructions it can follow", () => {
    const card = libraryWith(["card", "heading", "text"], "Card");
    const prompt = createKamodOpenUISystemPrompt({ library: card });
    expect(prompt).toContain(SIMPLE_CARD_LANG);
    expect(prompt).toContain("root = Card(");
    expect(prompt).not.toContain('Form("');
    expect(prompt).not.toContain("Progress(");
    expect(prompt).not.toContain("### Forms");
    expect(prompt).not.toContain(FORM_NOTE);
    expectParsesAndRenders(card, SIMPLE_CARD_LANG, "Welcome");

    const button = libraryWith(["button"], "Button");
    const buttonPrompt = createKamodOpenUISystemPrompt({ library: button });
    expect(buttonPrompt).not.toContain("## Examples");
    expect(buttonPrompt).toContain("Button(");
    expect(buttonPrompt).not.toContain("Stack(");
    expect(buttonPrompt).not.toContain('Form("');
    expect(buttonPrompt.length).toBeLessThan(prompt.length);
  });

  it("includes a tabs example only when Tabs is the root", () => {
    const tabs = libraryWith(["tabs", "alert", "switch", "button", "text"], "Tabs");
    const prompt = createKamodOpenUISystemPrompt({ library: tabs });
    expect(prompt).toContain(SETTINGS_UI_LANG);
    expect(prompt).not.toContain("Progress(");
    expectParsesAndRenders(tabs, SETTINGS_UI_LANG, "Dark mode");
  });

  it("omits examples when includeExamples is false and keeps preamble and extra rules", () => {
    const full = prompts.default;
    const quiet = createKamodOpenUISystemPrompt({
      library: presets.default,
      includeExamples: false,
      preamble: "Answer with OpenUI Lang only.",
      additionalInstructions: ["Prefer short labels.", CSS_RULE],
    });
    expect(quiet.startsWith("Answer with OpenUI Lang only.")).toBe(true);
    expect(quiet).not.toContain("## Examples");
    expect(quiet).not.toContain(STATUS_CARD_LANG);
    expect(quiet).toContain("Prefer short labels.");
    expect(quiet).toContain("### Forms");
    expect(count(quiet, CSS_RULE)).toBe(1);
    expect(quiet.length).toBeLessThan(full.length);
  });

  it("lists each added rule once and stays shorter as components drop out", () => {
    for (const prompt of Object.values(prompts)) {
      expect(count(prompt, CSS_RULE)).toBe(1);
      expect(count(prompt, "Do not wrap output in Markdown code fences.")).toBe(1);
      expect(prompt).not.toContain("Do not emit Markdown code blocks.");
      expect(prompt).not.toContain("Do not invent unknown components.");
    }
    expect(count(prompts.default, FORM_NOTE)).toBe(1);
    expect(count(prompts.forms, FORM_NOTE)).toBe(1);
    expect(count(prompts.basic, FORM_NOTE)).toBe(0);
    expect(prompts.basic.length).toBeLessThan(prompts.default.length);
    expect(prompts.forms.length).toBeLessThan(prompts.default.length);
  });
});
