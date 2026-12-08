import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { render, screen } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import { Textarea } from "./Textarea";

const themes = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../themes/src/generated",
);

const modeBlock = (file: string, mode: string) => {
  const css = readFileSync(path.join(themes, file), "utf8");
  const start = css.indexOf(`/* mode: ${mode} */`);
  const next = css.indexOf("/* mode:", start + 1);
  return css.slice(start, next === -1 ? undefined : next);
};

const declaration = (css: string, name: string) => {
  const match = css.match(new RegExp(`${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`${name} fehlt`);
  return match[1].trim();
};

describe("Textarea", () => {
  it("connects a label and an error to a multiline value", () => {
    render(
      <div>
        <label for="note">Notes</label>
        <Textarea
          id="note"
          size="md"
          defaultValue={"First line\nSecond line"}
          aria-invalid="true"
          aria-describedby="note-error"
        />
        <p id="note-error" role="alert">
          Add a second line.
        </p>
      </div>,
    );
    const field = screen.getByLabelText("Notes");
    expect(field.tagName).toBe("TEXTAREA");
    expect(field).toHaveAttribute("data-slot", "textarea");
    expect(field).toHaveValue("First line\nSecond line");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAttribute("aria-describedby", "note-error");
    expect(screen.getByRole("alert")).toHaveTextContent("Add a second line.");
    expect(field.className).toContain("min-h-(--field-height)");
    expect(field.className).toContain("px-(--field-padding-inline)");
    expect(field.className).toContain("text-(length:--field-font-size)");
    expect(field.className).toContain("rounded-[var(--field-radius,var(--radius))]");
  });

  it("uses the emitted field height in Kamod and Watson, light and dark", () => {
    const contexts = [
      { file: "default-light.css", mode: "light", theme: "kamod", token: "2rem", height: "32px" },
      { file: "default-dark.css", mode: "dark", theme: "kamod", token: "2rem", height: "32px" },
      { file: "watson.css", mode: "light", theme: "watson", token: "50px", height: "50px" },
      { file: "watson.css", mode: "dark", theme: "watson", token: "50px", height: "50px" },
    ];
    for (const context of contexts) {
      const css = modeBlock(context.file, context.mode);
      expect(declaration(css, "--field-height")).toBe(context.token);
      expect(declaration(css, "--field-padding-inline")).toBe(
        context.theme === "kamod" ? "0.75rem" : "16px",
      );
      expect(declaration(css, "--field-font-size")).toBe(
        context.theme === "kamod" ? "0.875rem" : "16px",
      );
      const fieldVars = [...css.matchAll(/(--field-[a-z-]+):\s*([^;]+);/g)]
        .map((match) => `${match[1]}:${match[2].trim()}`)
        .join(";");
      const { unmount } = render(
        <div data-theme-scope="" data-theme={context.theme} class={context.mode}>
          <style>{`[data-theme-scope]{${fieldVars};font-size:16px} [data-slot="textarea"]{min-height:var(--field-height)}`}</style>
          <Textarea aria-label={`${context.theme} ${context.mode}`} size="md" />
        </div>,
      );
      const field = screen.getByLabelText(`${context.theme} ${context.mode}`);
      expect(field.className).toContain("min-h-(--field-height)");
      expect(getComputedStyle(field).minHeight).toBe(context.height);
      unmount();
    }
  });
});
