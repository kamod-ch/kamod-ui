/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/preact";
import { afterEach, expect, it } from "vitest";
import { OpenUIPlayground } from "./OpenUIPlayground";

afterEach(cleanup);

const EVENT_LANG = `root = Stack([save, open], "md")
save = Button("Save", "default", "md", false, { type: "event", name: "refresh", payload: { token: "river-token" } })
open = Button("Open", "default", "md", false, { type: "navigate", target: "/settings/river-path" })`;

const PASSWORD_FORM = `root = Form("contact", [secret, submit])
secret = Input("password", "Password", "password")
submit = SubmitButton("Send")`;

function replaceEditor(editor: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  setter?.call(editor, value);
  fireEvent.input(editor);
}

function typeInto(input: HTMLElement, value: string) {
  const element = input as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(element, value);
  fireEvent.input(element);
}

it("logs event type, form name, and field names without values or payloads", async () => {
  const view = render(<OpenUIPlayground />);
  const editor = view.getByLabelText("OpenUI Lang") as HTMLTextAreaElement;
  const log = () => view.container.querySelector(".openui-playground-log-output");

  replaceEditor(editor, EVENT_LANG);
  fireEvent.click(view.getByRole("button", { name: "Update preview" }));
  fireEvent.click(await waitFor(() => view.getByRole("button", { name: "Save" })));
  fireEvent.click(view.getByRole("button", { name: "Open" }));

  replaceEditor(editor, PASSWORD_FORM);
  fireEvent.click(view.getByRole("button", { name: "Update preview" }));
  const password = await waitFor(() => view.getByLabelText("Password"));
  typeInto(password, "river-secret");
  fireEvent.click(view.getByRole("button", { name: "Send" }));

  await waitFor(() => {
    expect(log()?.textContent).toContain("submit contact password");
  });
  const text = log()?.textContent ?? "";
  expect(text).toContain("event refresh");
  expect(text).toContain("navigate");
  expect(text).not.toContain("river-token");
  expect(text).not.toContain("river-secret");
  expect(text).not.toContain("river-path");
  expect(text).not.toContain("{");
});
