import { createParser } from "@openuidev/react-lang";
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it, vi } from "vitest";
import { componentReference } from "../library/componentReference";
import { createKamodOpenUILibrary, kamodOpenUILibrary } from "../library/createLibrary";
import { basicPreset } from "../presets/basic";
import { formsPreset } from "../presets/forms";
import { KamodOpenUIRenderer } from "../renderer/KamodOpenUIRenderer";
import { measureResolvedTree } from "../security/limits";
import { CONTACT_FORM_LANG, OVERVIEW_LANG, SETTINGS_UI_LANG, STATUS_CARD_LANG } from "./fixtures";

function entry(name: string) {
  const found = componentReference().find((component) => component.name === name);
  if (!found) throw new Error(`Missing component reference for ${name}`);
  return found;
}

describe("component reference", () => {
  it("reads Stack children and positional defaults from the library schema", () => {
    const stack = entry("Stack");
    expect(stack.args.map((arg) => arg.name)).toEqual(["children", "gap", "align", "width"]);
    expect(stack.args[1]?.defaultValue).toBe("md");
    expect(stack.children).toEqual(
      expect.arrayContaining(["Heading", "Grid", "Card", "Form", "Tabs"]),
    );
    expect(entry("Grid").children).not.toContain("Form");
    expect(entry("Grid").children).not.toContain("Tabs");
    expect(entry("Grid").children).not.toContain("Grid");
    expect(entry("Badge").args.map((arg) => arg.name)).toEqual(["label", "tone"]);
    expect(entry("Badge").variants.find((variant) => variant.prop === "tone")?.values).toEqual([
      "neutral",
      "info",
      "success",
      "warning",
      "danger",
    ]);
    expect(entry("Heading").args.map((arg) => arg.name)).toEqual(["content", "level"]);
    expect(entry("Button").args.map((arg) => arg.name)).toEqual([
      "label",
      "variant",
      "size",
      "disabled",
      "action",
    ]);
  });
});

describe("compatibility fixtures", () => {
  it("keeps the handwritten status, contact, and settings calls", () => {
    expect(STATUS_CARD_LANG).toContain('Badge("Healthy", "success")');
    expect(STATUS_CARD_LANG).toContain('Heading("All systems go", "3")');
    expect(STATUS_CARD_LANG).toContain(
      'Button("Refresh", "outline", "sm", false, { type: "event", name: "refresh" })',
    );
    expect(CONTACT_FORM_LANG).toContain('Input("name", "Name", "text", "Jane Doe")');
    expect(CONTACT_FORM_LANG).toContain('Input("email", "Email", "email", "jane@example.com")');
    expect(CONTACT_FORM_LANG).toContain('SubmitButton("Send message")');
    expect(SETTINGS_UI_LANG).toContain(
      'Alert("Workspace settings", "Changes apply to all members.", "info")',
    );
    expect(SETTINGS_UI_LANG).toContain('Switch("darkMode", "Dark mode")');
    expect(SETTINGS_UI_LANG).toContain(
      'Button("Save", "default", "md", false, { type: "event", name: "save_settings" })',
    );
    expect(
      componentReference().some((component) => component.description === STATUS_CARD_LANG),
    ).toBe(false);
  });

  it("renders the same visible text, variants, and actions", () => {
    cleanup();
    const status = render(<KamodOpenUIRenderer content={STATUS_CARD_LANG} />);
    expect(status.getByText("Healthy").getAttribute("data-variant")).toBe("success");
    expect(status.getByRole("heading", { name: "All systems go" }).tagName).toBe("H3");
    const refresh = status.getByRole("button", { name: "Refresh" });
    expect(refresh.getAttribute("data-variant")).toBe("outline");
    const onAction = vi.fn();
    cleanup();
    render(<KamodOpenUIRenderer content={STATUS_CARD_LANG} onAction={onAction} />)
      .getByRole("button", { name: "Refresh" })
      .click();
    expect(onAction.mock.calls[0]?.[0]).toEqual({ type: "event", name: "refresh", payload: {} });

    cleanup();
    const contact = render(<KamodOpenUIRenderer content={CONTACT_FORM_LANG} />);
    expect(contact.getByLabelText("Name")).toHaveProperty("placeholder", "Jane Doe");
    expect(contact.getByLabelText("Email")).toHaveProperty("type", "email");
    expect(contact.getByText("Send message")).toBeTruthy();
    const onSubmit = vi.fn();
    cleanup();
    render(<KamodOpenUIRenderer content={CONTACT_FORM_LANG} onSubmit={onSubmit} />)
      .getByRole("button", { name: "Send message" })
      .click();
    expect(onSubmit.mock.calls[0]?.[0].formName).toBe("contact");

    cleanup();
    const settings = render(<KamodOpenUIRenderer content={SETTINGS_UI_LANG} />);
    expect(
      settings
        .getByText("Workspace settings")
        .closest("[data-variant]")
        ?.getAttribute("data-variant"),
    ).toBe("info");
    expect(settings.getByRole("switch", { name: "Dark mode" })).toBeTruthy();
    const save = vi.fn();
    cleanup();
    render(<KamodOpenUIRenderer content={SETTINGS_UI_LANG} onAction={save} />)
      .getByRole("button", { name: "Save" })
      .click();
    expect(save.mock.calls[0]?.[0]).toEqual({
      type: "event",
      name: "save_settings",
      payload: {},
    });
  });
});

describe("overview composition", () => {
  const parser = createParser(kamodOpenUILibrary.toJSONSchema(), kamodOpenUILibrary.root);

  it("parses, renders on the server, and handles client actions", () => {
    const result = parser.parse(OVERVIEW_LANG);
    expect(result.meta.errors).toEqual([]);
    expect(result.root?.typeName).toBe("Stack");
    const html = renderToString(<KamodOpenUIRenderer content={OVERVIEW_LANG} />);
    expect(html).toContain("Overview");
    expect(html).toContain("First card");
    expect(html).toContain("Second card");
    expect(html).toContain("Send");

    const onAction = vi.fn();
    const onSubmit = vi.fn();
    const view = render(
      <KamodOpenUIRenderer content={OVERVIEW_LANG} onAction={onAction} onSubmit={onSubmit} />,
    );
    fireEvent.click(view.getByRole("tab", { name: "Two" }));
    expect(view.getByRole("tab", { name: "Two" }).getAttribute("aria-selected")).toBe("true");
    expect(view.getByText("Second panel")).toBeTruthy();
    view.getByRole("button", { name: "Open" }).click();
    expect(onAction.mock.calls[0]?.[0]).toEqual({ type: "event", name: "open_alpha", payload: {} });
    view.getByRole("button", { name: "Send" }).click();
    expect(onSubmit.mock.calls[0]?.[0].formName).toBe("contact");
  });

  it("keeps preset catalogs and tree limits in force", () => {
    const basic = createParser(basicPreset.toJSONSchema(), basicPreset.root).parse(OVERVIEW_LANG);
    expect(basic.meta.errors.some((error) => error.component === "Form")).toBe(true);
    const forms = createParser(formsPreset.toJSONSchema(), formsPreset.root).parse(OVERVIEW_LANG);
    expect(forms.meta.errors.some((error) => error.component === "Grid")).toBe(true);
    expect(forms.meta.errors.some((error) => error.component === "Tabs")).toBe(true);

    const parsed = parser.parse(OVERVIEW_LANG);
    const measured = measureResolvedTree(parsed.root, kamodOpenUILibrary.security);
    expect(measured.violation).toBeNull();
    const shown = render(
      <KamodOpenUIRenderer
        content={OVERVIEW_LANG}
        library={createKamodOpenUILibrary({ security: { maxTotalNodes: measured.nodes } })}
      />,
    );
    expect(shown.getByRole("heading", { name: "Overview" })).toBeTruthy();
    cleanup();
    const hidden = render(
      <KamodOpenUIRenderer
        content={OVERVIEW_LANG}
        library={createKamodOpenUILibrary({
          security: { maxChildrenPerNode: 3 },
        })}
      />,
    );
    expect(hidden.queryByRole("heading", { name: "Overview" })).toBeNull();
    expect(hidden.getByText("Unable to render this interface.")).toBeTruthy();
  });
});
