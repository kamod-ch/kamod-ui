import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { About01 } from "./about-01";
import { About01Preview } from "./preview";

afterEach(() => cleanup());

const story = (id: string, heading: string) => ({
  id,
  heading,
  body: `${heading} body.`,
});

describe("About 1", () => {
  it("renders the full preview draft", () => {
    render(<About01Preview />);
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Work that stays close to the people doing it",
      }),
    ).toBeTruthy();
    expect(screen.getByText(/Fieldnote is a small product studio/)).toBeTruthy();
    expect(
      screen.getByRole("img", {
        name: "Illustration of three teammates at a long table, each with a laptop, and a shared notebook in the middle.",
      }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["How the studio began", "How the week actually runs"]);
  });

  it("reads a long title and one story before any image", () => {
    const heading =
      "A practice that stays with the work long after the first conversation has ended";
    render(
      <About01
        heading={heading}
        stories={[{ id: "only", heading: "One story", body: "Only this story is shown." }]}
      />,
    );
    const section = document.querySelector("[data-slot=block-about-01]")!;
    expect([...section.querySelectorAll("h2, img, h3, p")].map((node) => node.tagName)).toEqual([
      "H2",
      "H3",
      "P",
    ]);
    expect(section.querySelector("h2")?.textContent).toBe(heading);
    expect(section.querySelector("img")).toBeNull();
    expect(section.querySelector("[data-slot=about-01-stories]")?.className).toContain("max-w-2xl");
  });

  it("renders caller copy without an image or leftover image wrapper", () => {
    render(
      <About01
        heading="Our practice"
        intro="We publish the notes with the work."
        stories={[story("notes", "Field notes")]}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Our practice" })).toBeTruthy();
    expect(screen.getByText("We publish the notes with the work.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Field notes" })).toBeTruthy();
    expect(document.querySelector("img")).toBeNull();
    expect(document.querySelector("[data-slot=about-01-stories]")?.className).toContain(
      "max-w-2xl",
    );
  });

  it("omits the intro, image, and story regions when those contents are absent", () => {
    render(<About01 heading="Only a heading" intro="   " stories={[]} />);
    expect(screen.getByRole("heading", { level: 2, name: "Only a heading" })).toBeTruthy();
    expect(document.querySelector("p")).toBeNull();
    expect(document.querySelector("img")).toBeNull();
    expect(document.querySelector("[data-slot=about-01-stories]")).toBeNull();
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  });

  it("keeps several stories in a wrapping grid", () => {
    render(
      <About01
        heading="Chapters"
        stories={[story("one", "One"), story("two", "Two"), story("three", "Three")]}
      />,
    );
    const stories = document.querySelector("[data-slot=about-01-stories]");
    expect(stories?.className).toContain("md:grid-cols-2");
    expect(stories?.className).not.toContain("max-w-2xl");
    expect(stories?.children).toHaveLength(3);
    expect(
      [...screen.getAllByRole("heading", { level: 3 })].map((heading) => heading.textContent),
    ).toEqual(["One", "Two", "Three"]);
  });

  it("accepts a decorative image and does not invent duplicate ids", () => {
    const { container } = render(
      <div>
        <About01
          heading="First"
          stories={[]}
          image={{ src: "/decorative.svg", alt: "", width: 1600, height: 900 }}
        />
        <About01
          id="second-about"
          class="bg-card"
          heading="Second"
          stories={[story("only", "Only")]}
        />
      </div>,
    );
    const image = container.querySelector("img");
    expect(image?.getAttribute("alt")).toBe("");
    expect(image?.getAttribute("width")).toBe("1600");
    expect(image?.getAttribute("height")).toBe("900");
    expect([...container.querySelectorAll("[id]")].map((element) => element.id)).toEqual([
      "second-about",
    ]);
    expect(container.querySelector("#second-about")?.className).toContain("bg-card");
    expect(container.querySelectorAll("#second-about")).toHaveLength(1);
  });

  it("keeps demo fixtures and docs modules out of the production component", () => {
    const source = readFileSync(resolve(import.meta.dirname, "about-01.tsx"), "utf8");
    expect(source).not.toMatch(/preview|team-workspace|Fieldnote|ui-docs/);
  });
});
