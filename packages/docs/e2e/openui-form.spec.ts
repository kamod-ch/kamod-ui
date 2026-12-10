import { expect, type Locator, type Page, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://matomo.kamod.ch/**", (route) => route.fulfill({ status: 204 }));
  await page.goto("./component-preview-frame.htm?component=openui-form&example=0");
  await expect(page.locator('[data-preview-ready="true"]')).toBeAttached();
});

async function submissions(section: Locator) {
  return section.locator("ol li").allTextContents();
}

async function fillEmail(page: Page, sectionId: string, label: string, value: string) {
  const section = page.getByTestId(sectionId);
  await section.getByLabel(label).fill(value);
  return section;
}

test("a valid form submits once from the button and once from Enter", async ({ page }) => {
  const clickSection = await fillEmail(page, "valid-click", "Email", "ada@example.com");
  await clickSection.getByRole("button", { name: "Send" }).click();
  await expect(clickSection.locator("ol li")).toHaveCount(1);

  const enterSection = await fillEmail(page, "valid-enter", "Email", "ada@example.com");
  await enterSection.getByLabel("Email").press("Enter");
  await expect(enterSection.locator("ol li")).toHaveCount(1);

  for (const section of [clickSection, enterSection]) {
    const [raw] = await submissions(section);
    expect(JSON.parse(raw ?? "")).toEqual({
      formName: "contact",
      formState: {
        contact: {
          email: { value: "ada@example.com" },
        },
      },
    });
  }
});

test("Enter does not submit an untouched required field or an invalid email", async ({ page }) => {
  const required = page.getByTestId("required-enter");
  await required.getByLabel("Name").press("Enter");
  await expect(required.locator("ol li")).toHaveCount(0);

  const email = await fillEmail(page, "invalid-email-enter", "Email", "not-an-email");
  await email.getByLabel("Email").press("Enter");
  await expect(email.locator("ol li")).toHaveCount(0);
});

test("Enter submits the named form that owns the focused field", async ({ page }) => {
  const section = page.getByTestId("two-forms");
  await section.getByLabel("Alpha email").fill("alpha@example.com");
  await section.getByLabel("Beta email").fill("beta@example.com");
  await section.getByLabel("Beta email").press("Enter");

  await expect(section.locator("ol li")).toHaveCount(1);
  const [raw] = await submissions(section);
  const parsed = JSON.parse(raw ?? "") as { formName?: string; formState?: unknown };
  expect(parsed.formName).toBe("beta");
  expect(JSON.stringify(parsed.formState)).toContain("beta@example.com");
  expect(JSON.stringify(parsed.formState)).not.toContain("alpha@example.com");
});
