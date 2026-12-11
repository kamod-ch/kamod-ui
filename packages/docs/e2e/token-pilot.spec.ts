import { expect, test } from "@playwright/test";

/**
 * Layout measurement in Chromium. The unit tests only check DOM attributes.
 * At a 16px root font size, Kamod `button.height` is `2rem` (32px) and Watson is `46px`.
 */
test("release-note Save button height follows the brand at a 16px root", async ({ page }) => {
  await page.goto("/docs/theming/token-overrides");
  await expect(page.locator("html")).toHaveClass(/pp-ready/);
  const pageTheme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  const scope = page.locator(".token-pilot-scope");
  await expect(scope).toBeVisible();
  await expect(scope).toHaveAttribute("data-token-pilot-ready", "true");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "16px";
  });

  const save = scope.getByRole("button", { name: "Save" });
  const title = scope.getByRole("textbox", { name: "Title" });
  await expect(title).toHaveAttribute("aria-invalid", "true");
  const errorId = await title.getAttribute("aria-describedby");
  expect(errorId).toBeTruthy();
  await expect(scope.locator(`[id="${errorId}"]`)).toHaveText("This title is already used.");
  await expect(save).toBeEnabled();

  const height = async () => Math.round((await save.boundingBox())?.height ?? 0);

  await expect.poll(height).toBe(32);
  await scope.getByRole("button", { name: "Dark" }).click();
  await expect(scope).toHaveClass(/dark/);
  await expect.poll(height).toBe(32);

  await scope.getByRole("button", { name: "Watson" }).click();
  await expect(scope).toHaveAttribute("data-theme", "watson");
  await expect.poll(height).toBe(46);
  await scope.getByRole("button", { name: "Light" }).click();
  await expect(scope).toHaveClass(/light/);
  await expect.poll(height).toBe(46);

  expect(await scope.getAttribute("data-theme")).toBe("watson");
  expect(await page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe(
    pageTheme,
  );
});
