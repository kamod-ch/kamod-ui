/** @vitest-environment jsdom */
import { renderToString } from "preact-render-to-string";
import { expect, it } from "vitest";
import { ReleaseNoteCard } from "./ReleaseNoteCard";

it("keeps label and error relationships apart and uses the button default height", () => {
  const html = renderToString(
    <div>
      <ReleaseNoteCard />
      <ReleaseNoteCard />
    </div>,
  );
  const document = new DOMParser().parseFromString(html, "text/html");
  const inputs = [...document.querySelectorAll<HTMLInputElement>('[data-slot="input"]')];
  expect(inputs).toHaveLength(2);
  const links = inputs.map((input) => {
    const id = input.getAttribute("id");
    const label = [...document.querySelectorAll("label")].find(
      (node) => node.getAttribute("for") === id,
    );
    const errorId = input.getAttribute("aria-describedby");
    const error = document.getElementById(errorId ?? "");
    expect(label?.textContent).toBe("Title");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.defaultValue).toBe("Spring launch");
    expect(error?.textContent).toBe("This title is already used.");
    expect(error?.getAttribute("role")).toBe("alert");
    return { id, errorId };
  });
  expect(links[0].id).not.toBe(links[1].id);
  expect(links[0].errorId).not.toBe(links[1].errorId);
  expect(links[0].errorId).not.toBe(links[1].id);

  const saves = [...document.querySelectorAll('[data-slot="button"]')].filter(
    (button) => button.textContent === "Save",
  );
  expect(saves).toHaveLength(2);
  for (const button of saves) {
    expect(button.getAttribute("data-size")).toBe("default");
    expect(button.className).toContain("h-(--button-height)");
  }
});
