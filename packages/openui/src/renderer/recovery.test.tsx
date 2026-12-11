import { render, waitFor } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import { SIMPLE_CARD_LANG } from "../examples/fixtures";
import { KamodOpenUIRenderer } from "./KamodOpenUIRenderer";

const UNKNOWN = `root = NotARealComponent("x")`;
const FALLBACK = "Unable to render this interface.";

const BASE_FORM = `root = Form("contact", [email])
email = Input("email", "Email", "email")`;

const EXTENDED_FORM = `root = Form("contact", [email, note])
email = Input("email", "Email", "email")
note = Text("Added while streaming.", "muted")`;

function typeInto(input: HTMLElement, value: string) {
  const element = input as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("KamodOpenUIRenderer recovery", () => {
  it("replaces a fatal fallback when the same instance receives valid content", async () => {
    const view = render(<KamodOpenUIRenderer content={UNKNOWN} />);

    await waitFor(() => {
      expect(view.getByText(FALLBACK)).toBeTruthy();
    });
    expect(view.queryByText("Welcome")).toBeNull();

    view.rerender(<KamodOpenUIRenderer content={SIMPLE_CARD_LANG} />);
    await waitFor(() => {
      expect(view.getByText("Welcome")).toBeTruthy();
    });
    expect(view.queryByText(FALLBACK)).toBeNull();

    view.rerender(<KamodOpenUIRenderer content={UNKNOWN} />);
    await waitFor(() => {
      expect(view.getByText(FALLBACK)).toBeTruthy();
    });
    expect(view.queryByText("Welcome")).toBeNull();
  });

  it("keeps partial output visible and still accepts a later correction", async () => {
    const view = render(<KamodOpenUIRenderer content={UNKNOWN} errorMode="partial" />);

    await waitFor(() => {
      expect(view.container.querySelector('[data-slot="kamod-openui-renderer"]')).toBeTruthy();
    });
    expect(view.queryByText(FALLBACK)).toBeNull();

    view.rerender(<KamodOpenUIRenderer content={SIMPLE_CARD_LANG} errorMode="partial" />);
    await waitFor(() => {
      expect(view.getByText("Welcome")).toBeTruthy();
    });
    expect(view.queryByText(FALLBACK)).toBeNull();
  });

  it("throws a critical error instead of covering the tree", () => {
    expect(() => render(<KamodOpenUIRenderer content={UNKNOWN} errorMode="throw" />)).toThrow(
      /NotARealComponent|unknown component|could not be parsed/i,
    );
  });

  it("keeps a focused field and its edited value while the same response grows", async () => {
    const view = render(<KamodOpenUIRenderer content={BASE_FORM} isStreaming />);
    const input = await waitFor(() => view.getByLabelText("Email"));
    const slot = view.container.querySelector('[data-slot="kamod-openui-renderer"]');

    input.focus();
    typeInto(input, "kept@example.com");

    view.rerender(<KamodOpenUIRenderer content={EXTENDED_FORM} isStreaming />);

    await waitFor(() => {
      expect(view.getByText("Added while streaming.")).toBeTruthy();
    });
    expect(view.container.querySelector('[data-slot="kamod-openui-renderer"]')).toBe(slot);
    expect(view.getByLabelText("Email")).toBe(input);
    expect(document.activeElement).toBe(input);
    expect((input as HTMLInputElement).value).toBe("kept@example.com");

    view.rerender(<KamodOpenUIRenderer content={EXTENDED_FORM} isStreaming={false} />);

    expect(view.getByLabelText("Email")).toBe(input);
    expect(document.activeElement).toBe(input);
    expect((input as HTMLInputElement).value).toBe("kept@example.com");
  });
});
