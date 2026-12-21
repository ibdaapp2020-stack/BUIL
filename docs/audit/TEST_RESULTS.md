# Test Results

הפקודות הורצו ב־14 בדצמבר 2026 מתוך `c:\IBDA\BULDING`. לא בוצע תיקון כדי להעביר בדיקה.

| פקודה | תוצאה |
| --- | --- |
| `npx tsc --noEmit` ב־`frontend` | עבר. קוד יציאה 0 |
| `npx eslint . --max-warnings 0` ב־`frontend` | עבר. קוד יציאה 0 |
| `npx vitest run` ב־`frontend` | 3 קבצים, 12 בדיקות, עברו. 481ms. אזהרת Vite על טעינת `vitest.config.ts` כ־CommonJS |
| `npx next build` ב־`frontend` | עבר. Next.js 16.5.1. קומפילציה 413ms, TypeScript 2.6s. עמודים: `/`, `/projects`, `/settings`, `/admin`, `/project/[id]`, `/boq`, `/export`, `/_not-found` |
| `npm test` ב־`backend` | לא הורץ. אין `backend/node_modules` |
| `flutter test` | לא הורץ. פקודת `flutter` אינה מותקנת |
| דפדפן ב־audit זה | לא הורץ |
| חיבור Postgres או מיגרציה | לא בוצע, לפי הנחיה |

12 בדיקות ה־unit מכסות נוסחת בלוק ותקרה, ספירת דלת אומדן, מיפוי טאבים, ואת מחזור ה־Mock: התחברות, יצירה, חיפוש, מחיקה רכה, אישור אלמנט, חישוב, מחיר, העלאה, כשל מכוון, חסימת admin, וחתימות PDF (`%PDF`) ו־Excel (`PK`).

בסשן פיתוח קודם, לא בבדיקה הזו, נפתחו בדפדפן כניסה בעברית, פרויקט הדגמה, סינון בטון, דיאלוג דיוק, ייצוא, אנגלית LTR, ורוחב 390px. זה לא נספר כאן כהרצה חוזרת.

בדיקות אינטגרציה מול השרת אינן קיימות כסוויטה שהורצה. קיימים קבצי Jest תחת `backend/src/services/__tests__` לנוסחאות, דלתות, דיוק, JSON של vision, ומתן שם. הם לא רצו.
