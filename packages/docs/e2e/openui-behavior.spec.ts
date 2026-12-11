import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://matomo.kamod.ch/**", (route) => route.fulfill({ status: 204 }));
  await page.goto("./component-preview-frame.htm?component=openui-behavior&example=0");
  await expect(page.locator('[data-preview-ready="true"]')).toBeAttached();
});

test("a focused field keeps its edited value while the same response continues", async ({
  page,
}) => {
  const email = page.getByTestId("stream-focus").getByLabel("Email");
  await email.click();
  await email.fill("kept@example.com");
  await expect(email).toBeFocused();

  await page.evaluate(() => document.dispatchEvent(new Event("openui-append")));
  await expect(page.getByText("Added while streaming.")).toBeVisible();
  await expect(email).toBeFocused();
  await expect(email).toHaveValue("kept@example.com");

  await page.evaluate(() => document.dispatchEvent(new Event("openui-append")));
  await expect(email).toBeFocused();
  await expect(email).toHaveValue("kept@example.com");
});

test("Space, Enter, and the label toggle the Dark mode switch", async ({ page }) => {
  const control = page.getByRole("switch", { name: "Dark mode" });
  await control.focus();
  await page.keyboard.press("Space");
  await expect(control).toHaveAttribute("aria-checked", "true");

  await page.keyboard.press("Enter");
  await expect(control).toHaveAttribute("aria-checked", "false");

  await page.getByTestId("settings-switch").getByText("Dark mode").click();
  await expect(control).toHaveAttribute("aria-checked", "true");
});
