import { expect, type Page, test } from "@playwright/test";

const detail = "./blocks/about/about-01";
const preview = `${detail}/preview`;
const heading = "Work that stays close to the people doing it";
const imageDescription =
  "Illustration of three teammates at a long table, each with a laptop, and a shared notebook in the middle.";

async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}

test("walks from the directory to About 1, its source, prompt and standalone preview", async ({
  page,
}) => {
  await page.goto("./blocks");
  await page
    .getByRole("navigation", { name: "Block categories", exact: true })
    .getByRole("link", { name: "About 1 variant", exact: true })
    .click();
  await expect(page).toHaveURL(/\/blocks\/about\/?$/);
  await expect(page.locator("a.blocks-overview-card")).toHaveCount(1);
  await page.locator("a.blocks-overview-card").click();
  await expect(page).toHaveURL(/\/blocks\/about\/about-01\/?$/);
  const showcase = page.locator(".blocks-showcase");
  await expect(showcase.frameLocator("iframe").getByRole("heading", { level: 2 })).toHaveText(
    heading,
  );

  await showcase.getByRole("tab", { name: "Code", exact: true }).click();
  await expect(showcase.locator(".blocks-code-pane")).toContainText("export function About01");
  await expect(showcase.locator(".blocks-code-pane")).toContainText(
    "src/components/blocks/about/about-01/about-01.tsx",
  );

  await showcase.getByRole("tab", { name: "Prompt", exact: true }).click();
  const prompt = showcase.getByRole("tabpanel", { name: "Prompt", exact: true });
  await expect(prompt).toContainText("./components/blocks/about/about-01");
  await expect(prompt).toContainText("private workspace import");
  await expect(prompt).toContainText("https://www.shadcnblocks.com/block/about1");
  await expect(prompt).not.toContainText("login-form");

  const previewHref = await showcase
    .getByRole("link", { name: "Open Preview in a New Tab" })
    .getAttribute("href");
  expect(previewHref).toMatch(/\/blocks\/about\/about-01\/preview/);
  await page.goto(previewHref!);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(heading);
  await expect(page.locator("aside.docs-sidebar, .blocks-showcase")).toHaveCount(0);
});

test("serves the detail and preview on a direct request", async ({ page }) => {
  const previewHtml = await (await page.request.get("/blocks/about/about-01/preview/")).text();
  expect(previewHtml).toContain(heading);
  expect(previewHtml).not.toContain("blocks-showcase");

  await page.goto(detail);
  await expect(page.getByRole("heading", { level: 1, name: /About 1/ })).toBeVisible();
  await expect(page.locator("[aria-labelledby='about-01-installation']")).toContainText(
    'import { About01 } from "./components/blocks/about/about-01"',
  );
  await page.goto(preview);
  await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  await expect(page.locator("aside.docs-sidebar, article.blocks-showcase")).toHaveCount(0);
});

test("keeps reading order, the image description and both schemes inside the viewport", async ({
  page,
}) => {
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(preview);
    const section = page.locator("[data-slot=block-about-01]");
    await expect(section.getByRole("img")).toHaveAttribute("alt", imageDescription);
    expect(
      await section
        .locator("h2, p, img, h3")
        .evaluateAll((nodes) => nodes.map((node) => node.tagName)),
    ).toEqual(["H2", "P", "IMG", "H3", "P", "H3", "P"]);
    await expectNoHorizontalOverflow(page);

    await section.evaluate((node) => {
      node.querySelector("h2")!.textContent =
        "A practice that stays with the work long after the first conversation has ended";
      node.querySelector("img")?.remove();
      const stories = node.querySelector("[data-slot=about-01-stories]")!;
      while (stories.children.length > 1) stories.lastElementChild?.remove();
      stories.className = "max-w-2xl";
    });
    await expectNoHorizontalOverflow(page);
  }

  for (const scheme of ["light", "dark"] as const) {
    await page.goto(`${preview}/?previewTheme=kamod&previewScheme=${scheme}`);
    await expect(page.locator("html")).toHaveCSS("color-scheme", scheme);
    if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
    else await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  }
});
