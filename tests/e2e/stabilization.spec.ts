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
  await expect(page.getByRole("heading", { name: "הפרויקטים שלי" })).toBeVisible();
  await expect(page.getByText(VILLA).first()).toBeVisible();
}

test("mock workspace keeps a price through recalculation", async ({ page }) => {
  await login(page);

  await page.getByRole("button", { name: "פרויקט חדש" }).click();
  await page.getByLabel("שם הפרויקט").fill("פרויקט חדש");
  await page.getByRole("button", { name: "שמור" }).click();
  await page.getByLabel("כתובת", { exact: true }).fill("");
  await page.getByRole("button", { name: "שמור" }).click();
  await expect(page).toHaveURL(/\/project\//);
  await page.goto("/projects");
  await expect(page.getByText(VILLA).first()).toBeVisible();

  await page.getByRole("button", { name: "פעולות" }).first().click();
  await page.getByRole("button", { name: "עריכת פרויקט" }).click();
  await page.getByLabel("שם הפרויקט").fill("פרויקט ייצוב");
  await page.getByRole("button", { name: "שמור" }).click();
  await page.getByLabel("כתובת", { exact: true }).fill("תל אביב");
  await page.getByRole("button", { name: "שמור" }).click();
  await expect(page.getByText("פרויקט ייצוב")).toBeVisible();

  await page.getByRole("button", { name: "פתח פרויקט" }).filter({ hasText: "" }).first();
  await page.getByText(VILLA).first().click();
  await expect(page.getByText("מצב בדיקה: החדרים והאלמנטים הם נתוני דמה")).toBeVisible();

  const projectUrl = page.url().replace(/\/$/, "");
  await page.goto(`${projectUrl}/rooms`);
  await expect(page.getByText("סלון").first()).toBeVisible();
  await expect(page.getByText("המלבנים אינם זיהוי גיאומטרי מדויק של התוכנית").first()).toBeVisible();
  await page.getByLabel("שטח", { exact: true }).fill("40");
  const saveRoom = page.getByRole("button", { name: "שמירת נתוני חדר" });
  await saveRoom.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await saveRoom.click();
  await expect(page.getByText("נתוני החדר נשמרו")).toBeVisible();

  await page.goto(`${projectUrl}/elements`);
  await expect(page.getByRole("button", { name: "column — 64%", exact: true })).toBeVisible();

  await page.goto(`${projectUrl}/boq`);
  const columnRow = page.locator("tr").filter({ hasText: "בטון עמודים" });
  const slabRow = page.locator("tr").filter({ hasText: "בטון תקרה" });
  const before = (await slabRow.locator("[data-qty='concrete_slab']").innerText()).trim();
  await columnRow.locator("input").fill("125");
  await columnRow.locator("input").blur();
  await expect(columnRow.locator("input")).toHaveValue("125");

  await page.goto(`${projectUrl}/elements`);
  await page.getByRole("button", { name: "column — 64%", exact: true }).click();
  await page.getByLabel("רוחב (מ')").fill("0.5");
  await page.getByLabel("גובה (מ')").fill("3.2");
  await page.getByRole("button", { name: "שמור" }).click();
  await expect(page.getByRole("button", { name: /column — 64%/ }).nth(1)).toContainText("confirm");

  await page.goto(projectUrl);
  await expect(page.getByText("אין קריאה של הקובץ ואין קריאה ל-Claude")).toBeVisible();
  await page.getByRole("button", { name: "נתח תוכניות" }).click();
  await expect(page.getByText("החישובים הושלמו.")).toBeVisible();
  await page.goto(`${projectUrl}/boq`);
  const afterRow = page.locator("tr").filter({ hasText: "בטון עמודים" });
  await expect(afterRow.locator("input")).toHaveValue("125");
  const after = (await page.locator("[data-qty='concrete_slab']").innerText()).trim();
  expect(after).not.toBe(before);

  await page.goto(`${projectUrl}/plans`);
  await page.locator("#plan-file-input").setInputFiles({
    name: "level-test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.1 mock plan\n"),
  });
  await expect(page.getByText("ניתוח התוכנית הושלם.")).toBeVisible();
  await expect(page.getByText("מצב בדיקה: החדרים והאלמנטים הם נתוני דמה")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "הורד קובץ הבדיקה" }).click();
  expect((await downloadPromise).suggestedFilename()).toContain(".pdf");

  await page.locator("#plan-file-input").setInputFiles({
    name: "fail-plan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.1\n"),
  });
  await expect(page.getByText("הניתוח החזיר נתונים לא שלמים").first()).toBeVisible();

  await page.goto(`${projectUrl}/boq`);
  await expect(page.locator("tr").filter({ hasText: "בטון עמודים" }).locator("input")).toHaveValue("125");
  await page.reload();
  await expect(page.locator("tr").filter({ hasText: "בטון עמודים" }).locator("input")).toHaveValue("125");

  await page.goto(`${projectUrl}/reports`);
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
