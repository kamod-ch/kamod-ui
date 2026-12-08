import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  checkDesignContract,
  checkPilotContracts,
  loadSchema,
  repoRoot,
} from "./check-design-contract.mjs";

const root = repoRoot();
const buttonFile = path.join(root, "packages/core/src/components/button/design-contract.json");

describe("design contracts", () => {
  it("validates the pilot families against the shared schema and the component source", () => {
    const contracts = checkPilotContracts(root);
    expect(contracts.map((contract) => contract.id)).toEqual([
      "kamod.button",
      "kamod.input",
      "kamod.badge",
      "kamod.card",
      "kamod.textarea",
    ]);
  });

  it("binds button height to button.height when size is default", () => {
    const button = JSON.parse(readFileSync(buttonFile, "utf8"));
    expect(button.bindings[0]).toEqual({
      property: "height",
      token: "button.height",
      when: { size: "default" },
    });
    expect(button.bindings).toContainEqual({
      property: "hover-background",
      token: "button.hover-background",
      when: { variant: "default", state: "hover" },
    });
  });

  it("reports a mistyped binding property at that path", () => {
    const button = JSON.parse(readFileSync(buttonFile, "utf8"));
    const schema = loadSchema(root);
    button.bindings[0].property = "heigth";
    expect(() => checkDesignContract(button, schema)).toThrow(
      /\/bindings\/0\/property: unerlaubter Wert "heigth"/,
    );
  });

  it("reports an unknown state at that path", () => {
    const button = JSON.parse(readFileSync(buttonFile, "utf8"));
    const schema = loadSchema(root);
    button.bindings[0].when.state = "hoover";
    expect(() => checkDesignContract(button, schema)).toThrow(
      /\/bindings\/0\/when\/state: unbekannter Zustand "hoover"/,
    );
  });

  it("keeps href, asChild and variant link apart in the button source", () => {
    const source = readFileSync(
      path.join(root, "packages/core/src/components/button/Button.tsx"),
      "utf8",
    );
    const button = JSON.parse(readFileSync(buttonFile, "utf8"));
    expect(source).toContain("href?: undefined");
    expect(source).toContain("asChild = false");
    expect(source).toContain('link: "h-auto');
    expect(source).toContain("h-(--button-height)");
    expect(button.semantics.map((item) => item.id)).toEqual(["href", "aschild", "variant-link"]);
  });

  it("requires an accessible name for the icon-only sizes in the button source", () => {
    const source = readFileSync(
      path.join(root, "packages/core/src/components/button/Button.tsx"),
      "utf8",
    );
    const button = JSON.parse(readFileSync(buttonFile, "utf8"));
    const iconOnly = button.states.find((state) => state.id === "icon-only");
    expect(iconOnly.sizes).toEqual(["icon", "icon-xs", "icon-sm", "icon-lg"]);
    for (const size of iconOnly.sizes) {
      expect(source).toMatch(new RegExp(`(?:^|\\n)\\s*(?:"${size}"|${size}):`));
    }
    expect(button.accessibility).toEqual([
      { id: "icon-only-name", assertion: "accessible-name", when: { state: "icon-only" } },
    ]);
    expect(source).not.toContain("aria-label");
  });

  it("records the input label and error as instance relations, with md as the regular size", () => {
    const source = readFileSync(
      path.join(root, "packages/core/src/components/input/Input.tsx"),
      "utf8",
    );
    const input = checkPilotContracts(root).find((contract) => contract.id === "kamod.input");
    expect(source).toContain('defaultVariants: { size: "md" }');
    expect(source).toContain("h-(--field-height)");
    expect(source).toContain("aria-invalid:border-error");
    expect(input.relations.map((relation) => relation.ids)).toEqual(["instance", "instance"]);
    expect(input.bindings).toContainEqual({
      property: "invalid-border",
      token: "color.error.fill",
      when: { state: "invalid" },
    });
  });

  it("binds the textarea minimum height to field.height and keeps label and error on the instance", () => {
    const source = readFileSync(
      path.join(root, "packages/core/src/components/textarea/Textarea.tsx"),
      "utf8",
    );
    const textarea = checkPilotContracts(root).find((contract) => contract.id === "kamod.textarea");
    expect(source).toContain('defaultVariants: { size: "md" }');
    expect(source).toContain("min-h-(--field-height)");
    expect(source).toContain("px-(--field-padding-inline)");
    expect(source).toContain("text-(length:--field-font-size)");
    expect(source).toContain("var(--field-radius,var(--radius))");
    expect(source).toContain("aria-invalid:border-error");
    expect(source).not.toContain("htmlFor");
    expect(textarea.relations.map((relation) => relation.kind)).toEqual([
      "label-for",
      "aria-describedby",
    ]);
    expect(textarea.bindings).toContainEqual({
      property: "height",
      token: "field.height",
      when: { size: "md" },
    });
    expect(textarea.publicProps).toEqual(["size", "class", "disabled"]);
  });

  it("keeps the badge isLink flag out of the public props", () => {
    const source = readFileSync(
      path.join(root, "packages/core/src/components/badge/Badge.tsx"),
      "utf8",
    );
    const signature = source.slice(
      source.indexOf("export const Badge = ("),
      source.indexOf("}: BadgeProps"),
    );
    const badge = checkPilotContracts(root).find((contract) => contract.id === "kamod.badge");
    expect(source).toContain("isLink:");
    expect(signature).not.toContain("isLink");
    expect(badge.internalFlags).toEqual(["isLink"]);
    expect(badge.publicProps).not.toContain("isLink");
    expect(badge.variants.axes).not.toContain("isLink");
    expect(badge.variants.source).toBe("recipe");
  });

  it("describes card parts as composable and does not claim the API enforces them", () => {
    const source = readFileSync(
      path.join(root, "packages/core/src/components/card/Card.tsx"),
      "utf8",
    );
    const card = checkPilotContracts(root).find((contract) => contract.id === "kamod.card");
    expect(source).not.toContain("CardHeader");
    expect(card.apiEnforced).toBe(false);
    expect(card.parts.find((part) => part.id === "kamod.card.title").parents).toEqual([
      "kamod.card.header",
    ]);
    expect(card.parts.map((part) => part.export)).toEqual([
      "Card",
      "CardHeader",
      "CardTitle",
      "CardDescription",
      "CardContent",
      "CardFooter",
      "CardAction",
    ]);
  });
});
