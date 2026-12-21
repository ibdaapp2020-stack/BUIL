import { expect, test, type Page } from "@playwright/test";

const DEMO_EMAIL = "u@test.com";
const DEMO_PASSWORD = "P@ssw0rd";
const VILLA = "וילה הרצליה";

async function login(page: Page) {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByLabel("סיסמה").fill("wrong-password");
  await page.getByRole("button", { name: "התחברות" }).click();
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await page.getByLabel("סיסמה").fill(DEMO_PASSWORD);
  await page.getByLabel("אימייל").fill(DEMO_EMAIL);
  await page.getByRole("button", { name: "התחברות" }).click();
  await expect(page.getByRole("button", { name: new RegExp(VILLA) })).toBeVisible();
}

test("mock workspace keeps a price through recalculation", async ({ page }) => {
  await login(page);

  await page.getByRole("button", { name: "+ פרויקט חדש" }).click();
  await expect(page).toHaveURL(/\/project\//);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("button", { name: new RegExp(VILLA) })).toBeVisible();

  const created = page.locator("li").filter({ hasText: "פרויקט חדש" }).first();
  await created.getByRole("button", { name: "שנה שם פרויקט" }).click();
  await page.getByLabel("שם הפרויקט").fill("פרויקט ייצוב");
  await page.getByRole("button", { name: "שמור" }).click();
  await expect(page.getByText("פרויקט ייצוב")).toBeVisible();

  await page.getByRole("button", { name: new RegExp(VILLA) }).click();
  await expect(page.getByText("מצב בדיקה: החדרים והאלמנטים הם נתוני דמה")).toBeVisible();
  await expect(page.getByText("סלון").first()).toBeVisible();
  await expect(page.getByText("גרור לניווט · צבוט לזום")).toBeVisible();
  await expect(page.getByRole("button", { name: /column — 64%/ })).toBeVisible();

  await page.getByRole("button", { name: "BOQ" }).click();
  await page.getByRole("button", { name: "מחיר" }).click();
  const columnRow = page.locator(".rounded-xl").filter({ hasText: "בטון עמודים" });
  const quantity = columnRow.locator("span.text-kam-bright");
  const before = (await quantity.innerText()).trim();
  await columnRow.locator("input").fill("125");
  await columnRow.locator("input").blur();
  await expect(columnRow.locator("input")).toHaveValue("125");

  await page.getByRole("button", { name: "תוכנית" }).click();
  await page.getByRole("button", { name: /column — 64%/ }).click();
  await page.getByLabel("רוחב (מ')").fill("0.5");
  await page.getByLabel("גובה (מ')").fill("3.2");
  await page.getByRole("button", { name: "שמור" }).click();
  await expect(page.getByRole("button", { name: /column — 64%/ })).toContainText("confirm");

  await page.getByRole("button", { name: "ניתוח" }).click();
  await expect(page.getByText("אין קריאה של הקובץ ואין קריאה ל-Claude")).toBeVisible();
  await page.getByRole("button", { name: "נתח תוכניות" }).click();
  await expect(page.getByText("החישובים הושלמו.")).toBeVisible();
  await page.getByRole("button", { name: "מחיר" }).click();
  const afterRow = page.locator(".rounded-xl").filter({ hasText: "בטון עמודים" });
  await expect(afterRow.locator("input")).toHaveValue("125");
  const after = (await afterRow.locator("span.text-kam-bright").innerText()).trim();
  expect(after).not.toBe(before);

  await page.getByRole("button", { name: "תוכנית" }).click();
  await page.locator("#plan-file-input").setInputFiles({
    name: "level-test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.1 mock plan\n"),
  });
  await expect(page.getByText("ניתוח התוכנית הושלם.")).toBeVisible();
  await page.getByRole("button", { name: "תוכנית" }).click();
  await expect(page.getByText("מצב בדיקה: החדרים והאלמנטים הם נתוני דמה")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "הורד קובץ הבדיקה" }).click();
  expect((await downloadPromise).suggestedFilename()).toContain(".notice.txt");

  await page.locator("#plan-file-input").setInputFiles({
    name: "fail-plan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.1\n"),
  });
  await expect(page.getByText("הניתוח החזיר נתונים לא שלמים").first()).toBeVisible();

  await page.getByRole("button", { name: "BOQ" }).click();
  await page.getByRole("button", { name: "מחיר" }).click();
  await expect(page.locator(".rounded-xl").filter({ hasText: "בטון עמודים" }).locator("input")).toHaveValue("125");
  await page.reload();
  await page.getByRole("button", { name: "BOQ" }).click();
  await page.getByRole("button", { name: "מחיר" }).click();
  await expect(page.locator(".rounded-xl").filter({ hasText: "בטון עמודים" }).locator("input")).toHaveValue("125");

  await page.getByRole("button", { name: "ייצוא" }).click();
  const pdfPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "ייצא PDF" }).click();
  expect((await pdfPromise).suggestedFilename()).toContain(".pdf");

  await page.goto("/settings");
  await expect(page.getByText("Mock data")).toBeVisible();
  await page.getByLabel("שפה").selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await page.getByLabel("Language").selectOption("he");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "התנתקות" }).click();
  await expect(page.getByRole("heading", { name: "התחברות" })).toBeVisible();
});
