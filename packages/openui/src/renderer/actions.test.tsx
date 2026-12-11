import { render } from "@testing-library/preact";
import { describe, expect, it, vi } from "vitest";
import { KamodOpenUIRenderer } from "./KamodOpenUIRenderer";

const PAYLOAD = {
  title: "Ada",
  count: 0,
  ok: false,
  note: null,
  empty: "",
  tags: ["a", "b"],
  meta: { nested: true, list: [1, null] },
};

function typeInto(input: HTMLElement, value: string) {
  const element = input as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("KamodOpenUIRenderer actions", () => {
  it("does not submit when a Details button has no action", () => {
    const onAction = vi.fn();
    const onSubmit = vi.fn();
    const { getByRole } = render(
      <KamodOpenUIRenderer
        content={'root = Button("Details")'}
        onAction={onAction}
        onSubmit={onSubmit}
      />,
    );

    getByRole("button", { name: "Details" }).click();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onAction).toHaveBeenCalledTimes(1);
    const [action, event] = onAction.mock.calls[0] ?? [];
    expect(action).toEqual({
      type: "event",
      name: "continue_conversation",
      payload: {},
    });
    expect(event).toMatchObject({
      type: "continue_conversation",
      humanFriendlyMessage: "Details",
    });
  });

  it("delivers allowed event payload values unchanged", () => {
    const onAction = vi.fn();
    const onSubmit = vi.fn();
    const lang = `root = Button("Save", "default", "md", false, { type: "event", name: "save", payload: { title: "Ada", count: 0, ok: false, note: null, empty: "", tags: ["a", "b"], meta: { nested: true, list: [1, null] } } })`;
    const { getByRole } = render(
      <KamodOpenUIRenderer content={lang} onAction={onAction} onSubmit={onSubmit} />,
    );

    getByRole("button", { name: "Save" }).click();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction.mock.calls[0]?.[0]).toEqual({
      type: "event",
      name: "save",
      payload: PAYLOAD,
    });
  });

  it("keeps an allowed navigate action off the submit callback", () => {
    const onAction = vi.fn();
    const onSubmit = vi.fn();
    const lang = `root = Button("Open", "default", "md", false, { type: "navigate", target: "/settings" })`;
    const { getByRole } = render(
      <KamodOpenUIRenderer content={lang} onAction={onAction} onSubmit={onSubmit} />,
    );

    getByRole("button", { name: "Open" }).click();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction.mock.calls[0]?.[0]).toEqual({ type: "navigate", target: "/settings" });
  });

  it("keeps an explicit submit action on both callbacks", () => {
    const onAction = vi.fn();
    const onSubmit = vi.fn();
    const lang = `root = Button("Publish", "default", "md", false, { type: "submit", name: "contact" })`;
    const { getByRole } = render(
      <KamodOpenUIRenderer content={lang} onAction={onAction} onSubmit={onSubmit} />,
    );

    getByRole("button", { name: "Publish" }).click();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ formName: "contact" });
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction.mock.calls[0]?.[0]).toEqual({ type: "submit", name: "contact" });
  });
});

describe("KamodOpenUIRenderer forms", () => {
  it("submits a valid form once from the button, with the form name and current value", () => {
    const onSubmit = vi.fn();
    const lang = `root = Form("contact", [email, submit])
email = Input("email", "Email", "email")
submit = SubmitButton("Send")`;
    const { getByLabelText, getByRole } = render(
      <KamodOpenUIRenderer content={lang} onSubmit={onSubmit} />,
    );

    typeInto(getByLabelText("Email"), "ada@example.com");
    getByRole("button", { name: "Send" }).click();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submission = onSubmit.mock.calls[0]?.[0] as {
      formName?: string;
      event?: { humanFriendlyMessage?: string };
      formState?: {
        contact?: { email?: { value?: unknown; componentType?: unknown } };
      };
    };
    expect(submission.formName).toBe("contact");
    expect(submission.event?.humanFriendlyMessage).toBe("Send");
    expect(submission.formState).toEqual({
      contact: {
        email: { value: "ada@example.com", componentType: undefined },
      },
    });
  });

  it("does not submit an untouched required field", () => {
    const onSubmit = vi.fn();
    const lang = `root = Form("signup", [name, submit])
name = Input("name", "Name", "text", null, null, true)
submit = SubmitButton("Create")`;
    const { getByRole } = render(<KamodOpenUIRenderer content={lang} onSubmit={onSubmit} />);

    getByRole("button", { name: "Create" }).click();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("does not submit an invalid email", () => {
    const onSubmit = vi.fn();
    const lang = `root = Form("contact", [email, submit])
email = Input("email", "Email", "email")
submit = SubmitButton("Send")`;
    const { getByLabelText, getByRole } = render(
      <KamodOpenUIRenderer content={lang} onSubmit={onSubmit} />,
    );

    typeInto(getByLabelText("Email"), "not-an-email");
    getByRole("button", { name: "Send" }).click();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("does not submit from a disabled submit button", () => {
    const onSubmit = vi.fn();
    const lang = `root = Form("contact", [email, submit])
email = Input("email", "Email", "email")
submit = SubmitButton("Send", "default", true)`;
    const { getByLabelText, getByRole } = render(
      <KamodOpenUIRenderer content={lang} onSubmit={onSubmit} />,
    );

    typeInto(getByLabelText("Email"), "ada@example.com");
    getByRole("button", { name: "Send" }).click();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits when a disabled control would otherwise be invalid", () => {
    const onSubmit = vi.fn();
    const lang = `root = Form("contact", [email, submit])
email = Input("email", "Email", "email", null, null, false, true, "not-an-email")
submit = SubmitButton("Send")`;
    const { getByRole } = render(<KamodOpenUIRenderer content={lang} onSubmit={onSubmit} />);

    getByRole("button", { name: "Send" }).click();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      formName: "contact",
      formState: {
        contact: {
          email: { value: "not-an-email" },
        },
      },
    });
  });

  it("returns the named form that was submitted when two forms share the page", () => {
    const onSubmit = vi.fn();
    const lang = `root = Stack([alpha, beta], "md")
alpha = Form("alpha", [alphaEmail, alphaSend])
alphaEmail = Input("email", "Alpha email", "email")
alphaSend = SubmitButton("Save alpha")
beta = Form("beta", [betaEmail, betaSend])
betaEmail = Input("email", "Beta email", "email")
betaSend = SubmitButton("Save beta")`;
    const { getByLabelText, getByRole } = render(
      <KamodOpenUIRenderer content={lang} onSubmit={onSubmit} />,
    );

    typeInto(getByLabelText("Alpha email"), "alpha@example.com");
    typeInto(getByLabelText("Beta email"), "beta@example.com");
    getByRole("button", { name: "Save beta" }).click();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      formName: "beta",
      formState: {
        beta: {
          email: { value: "beta@example.com" },
        },
      },
    });
    expect(JSON.stringify(onSubmit.mock.calls[0]?.[0].formState)).not.toContain(
      "alpha@example.com",
    );
  });

  it("delivers a password field value unchanged on the host submit callback", () => {
    const onSubmit = vi.fn();
    const lang = `root = Form("contact", [secret, submit])
secret = Input("password", "Password", "password")
submit = SubmitButton("Send")`;
    const { getByLabelText, getByRole } = render(
      <KamodOpenUIRenderer content={lang} onSubmit={onSubmit} />,
    );

    typeInto(getByLabelText("Password"), "river-secret");
    getByRole("button", { name: "Send" }).click();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      formName: "contact",
      formState: {
        contact: {
          password: { value: "river-secret", componentType: undefined },
        },
      },
    });
    expect(onSubmit.mock.calls[0]?.[0].event).toMatchObject({
      type: "submit",
      humanFriendlyMessage: "Send",
    });
  });
});
