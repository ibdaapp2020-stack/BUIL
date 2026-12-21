import { expect, test } from "@playwright/test";

const password = "Local-Browser-User-96";

test("local test mode stores the takeoff in PostgreSQL", async ({ page }, testInfo) => {
  const email = `browser-${testInfo.project.name}-${Date.now()}@example.test`;
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "יצירת חשבון" }).click();
  await page.getByLabel("שם").fill("משתמש מקומי");
  await page.getByLabel("אימייל").fill(email);
  await page.getByLabel("סיסמה").fill(password);
  await page.getByRole("button", { name: "הרשמה" }).click();
  await expect(page.getByRole("button", { name: "+ פרויקט חדש" })).toBeVisible();

  await page.getByRole("button", { name: "+ פרויקט חדש" }).click();
  await expect(page).toHaveURL(/\/project\//);
  await expect(page.getByText("מצב בדיקה מקומי")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();

  const created = page.locator("li").filter({ hasText: "פרויקט חדש" }).first();
  await created.getByRole("button", { name: "שנה שם פרויקט" }).click();
  await page.getByLabel("שם הפרויקט").fill("פרויקט מקומי");
  await page.getByRole("button", { name: "שמור" }).click();
  await page.getByRole("button", { name: /פרויקט מקומי/ }).click();

  await page.locator("#plan-file-input").setInputFiles({
    name: "level-local.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.1\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"),
  });
  await expect(page.getByText("ניתוח התוכנית הושלם.")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "תוכנית" }).click();
  await expect(page.getByText("סלון").first()).toBeVisible();
  await expect(page.getByText("גרור לניווט · צבוט לזום")).toBeVisible();

  await page.getByRole("button", { name: "סלון" }).first().click();
  await page.getByRole("dialog").getByLabel("חדר").fill("סלון מקומי");
  await page.getByRole("dialog").getByRole("button", { name: "שמור" }).click();
  await expect(page.getByRole("button", { name: "סלון מקומי" })).toBeVisible();

  const column = page.getByRole("button", { name: /column — 88%/ });
  await column.click();
  await expect(column).toContainText("confirm");

  await page.getByRole("button", { name: "ניתוח" }).click();
  await expect(page.getByText("אין קריאה של הקובץ ואין קריאה ל-Claude")).toBeVisible();
  await page.getByRole("button", { name: "נתח תוכניות" }).click();
  await expect(page.getByText("החישובים הושלמו.")).toBeVisible({ timeout: 30_000 });

  await page.getByRole("button", { name: "BOQ" }).click();
  await page.getByRole("button", { name: "מחיר" }).click();
  const doorRow = page.locator(".rounded-xl").filter({ hasText: "דלתות" });
  const quantity = (await doorRow.locator("span.text-kam-bright").innerText()).trim();
  await doorRow.locator("input").fill("250");
  await doorRow.locator("input").blur();
  await expect(doorRow).toContainText("סה\"כ:");
  await expect(doorRow).not.toContainText("סה\"כ: —");

  await page.getByRole("button", { name: "ניתוח" }).click();
  await page.getByRole("button", { name: "נתח תוכניות" }).click();
  await expect(page.getByText("החישובים הושלמו.")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "BOQ" }).click();
  await page.getByRole("button", { name: "מחיר" }).click();
  const afterRow = page.locator(".rounded-xl").filter({ hasText: "דלתות" });
  await expect(afterRow.locator("input")).toHaveValue("250");
  expect((await afterRow.locator("span.text-kam-bright").innerText()).trim()).toBe(quantity);

  await page.getByRole("button", { name: "תוכנית" }).click();
  await expect(async () => {
    const download = page.waitForEvent("download", { timeout: 5_000 });
    await page.getByRole("button", { name: "הורד קובץ הבדיקה" }).click({ force: true, timeout: 5_000 });
    expect((await download).suggestedFilename()).toContain(".pdf");
  }).toPass({ timeout: 20_000 });

  await page.getByRole("button", { name: "ייצוא" }).click();
  const pdfPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "ייצא PDF" }).click();
  expect((await pdfPromise).suggestedFilename()).toContain(".pdf");

  await page.reload();
  await expect(page.getByRole("button", { name: "סלון מקומי" })).toBeVisible();
  await page.getByRole("button", { name: "BOQ" }).click();
  await page.getByRole("button", { name: "מחיר" }).click();
  await expect(page.locator(".rounded-xl").filter({ hasText: "דלתות" }).locator("input")).toHaveValue("250");

  await page.goto("/settings");
  await expect(page.getByText("Local test")).toBeVisible();
  await page.getByLabel("שפה").selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await page.getByLabel("Language").selectOption("he");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "התנתקות" }).click();
  await page.getByLabel("אימייל").fill(email);
  await page.getByLabel("סיסמה").fill(password);
  await page.getByRole("button", { name: "התחברות" }).click();
  await expect(page.getByText("פרויקט מקומי").first()).toBeVisible();
});
