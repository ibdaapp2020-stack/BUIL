# דוח שינוי ארכיטקטורה — Kammut AI

המערכת הומרה לפרויקט Next.js Full Stack אחד בשורש הריפו. תיקיות `frontend/` ו־`backend/` אינן חלק מהארכיטקטורה הפעילה. המבנה המקורי נשמר בענף `archive/split-architecture`.

ברירת המחדל נשארה Mock. לא חובר מסד נתונים מרוחק, ולא בוצעה קריאת Claude.

## מבנה חדש

```
package.json                 חבילה מרכזית אחת
src/app/                     מסכים ו־Route Handlers
src/app/api/                 כל נקודות ה־API
src/components/              רכיבי תצוגה
src/features/                מסכים מורכבים
src/hooks/                   לוגיקת מסך וקריאות נתונים
src/repositories/            גישת לקוח לנתונים, וגישת שרת לטבלאות
src/services/                לוגיקה עסקית בצד השרת
src/lib/db/                  Drizzle ו־13 הטבלאות
src/lib/auth/                JWT, הרשאות ובעלות על פרויקט
src/lib/ai/                  ניתוח תוכנית, JSON ו־pdftoppm
src/lib/calculations/        מנוע SI המשותף
src/lib/http/                מתאם Route Handler
src/store/                   Zustand
src/types/
src/utils/
src/constants/
src/data/                    נתוני Mock
src/workers/                 עבודות vision, calc ו־export
migrations/                  סכמת PostgreSQL
uploads/                     קבצים מקומיים
.local/                      נתוני PostgreSQL ו־Redis מקומיים
flutter/                     אפליקציית Flutter המקורית
```

`src/pages` לא נוצר. Next.js משתמש בתיקייה הזו ל־Pages Router.

אפליקציית Flutter הועברה מ־`app/` ל־`flutter/`, כי תיקיית `app` בשורש נתפסת על ידי Next.js כתיקיית ניתוב.

## צד השרת

כל נקודות ה־API הועברו ל־`src/app/api` כ־Route Handlers על Node.js:

- Auth: register, login, me, logout
- Projects: create, list, get, update, delete
- Files: list, authenticated download
- Upload: single and batch
- Jobs: get, batch, retry
- Plan: elements, rooms, room update, confirm, batch confirm
- Calc and BOQ: run, calculations, prices, boq
- Export: pdf, excel, whatsapp
- Subscriptions and Stripe webhook
- Admin: users and engineering rules
- Internal: convert DWG, run vision job
- Health: `/health` and `/api/health`

הלוגיקה העסקית נמצאת ב־`src/services`. הגישה למסד עברה ל־`src/repositories` ול־`src/lib/db`. Drizzle נשמר עם 13 הטבלאות: users, subscriptions, projects, files, jobs, plans, rooms, elements, calculations, engineering_rules, boq_items, corrections, revoked_tokens.

Claude נמצא ב־`src/lib/ai`. כש־`VISION_TEST_MODE` פעיל, או כשאין מפתח, `analyzePlan` מחזיר את ניתוח הבדיקה לפני כל קריאה ל־Claude.

האימות נמצא ב־`src/lib/auth`. JWT נטען רק כשנקודת API צריכה אותו, ולכן Mock עולה בלי לדרוש סוד בהפעלה. סוד חסר, קצר או placeholder עדיין נדחה.

מנוע החישובים נמצא ב־`src/lib/calculations`. הנוסחאות לא שונו.

קוד רגיש מסומן `server-only` ואינו מיובא ממסכי הלקוח.

## העלאות, PDF ועבודות ממושכות

העלאה נשמרת בדיסק תחת `uploads/plans`, עם אותם סוגי קבצים ואותה מגבלת גודל. הורדה נשארת מאומתת, בלי הגשה ציבורית של `/uploads`.

עיבוד PDF ממשיך לקרוא ל־`pdftoppm` דרך `child_process`. זה דורש Node ולא Edge. בהתקנה מקומית poppler צריך להיות מותקן כשהניתוח רץ מחוץ ל־VISION_TEST_MODE. ב־Mock ובמצב הבדיקה הקובץ אינו נשלח ל־Claude.

עבודות vision, calc ו־export רצות דרך BullMQ כש־Redis זמין. אם Redis אינו זמין, אותה עבודה רצה בתוך תהליך Next.js. כך העלאה וחישוב אינם נתקעים כשיש רק `npm run dev`.

בפריסה עתידית ל־Vercel, Route Handlers עם דיסק, `pdftoppm` ועבודות ארוכות מתאימים לשרת Node עם דיסק קבוע. סביבת serverless בלי דיסק ובלי poppler לא תריץ את צינור הקבצים המלא. הממשק ב־Mock אינו תלוי בזה.

## צד התצוגה

קובצי `page.tsx` נשארו קצרים ומציגים מסך מתוך `features`.

מסכי התחברות, רשימת פרויקטים, הגדרות וניהול פוצלו: הלוגיקה ב־hooks, הטופס וכרטיס הפרויקט ב־components, והמסך מרכיב אותם. עיצוב, חישובים וקריאות נתונים אינם יושבים באותו קובץ של הדף.

העיצוב, התרגומים, ההרשאות ותיקוני האבטחה נשמרו: אין GET ציבורי ל־uploads, הורדה מאומתת, JWT, ושמירת מחירים לפי `itemKey`.

## הפעלה

מצב Mock עולה בפקודה אחת:

```powershell
npm run dev
```

אין צורך בשני שרתים. מצב Local Test משתמש באותו תהליך Next.js וב־`/api`.

## בדיקות

| בדיקה | תוצאה |
| --- | --- |
| TypeScript `tsc --noEmit` | עבר |
| ESLint `--max-warnings 0` | עבר |
| Vitest | 13 עברו |
| Jest | 45 עברו, בדיקת האינטגרציה המקומית דולגה בלי הדגל שלה |
| `next build` | עבר, כולל כל נתיבי `/api` |
| Playwright Mock, desktop and mobile | 2 עברו |
| דפדפן Mock | התחברות, פרויקטים, תוכנית, BOQ, ייצוא, הגדרות, עברית ואנגלית |

בדיקת Playwright מול Local Test לא הורצה בסיבוב הזה. Postgres המקומי לא היה חייב לעלות בשביל Mock.

## גיבוי

המבנה המקורי נמצא בענף `archive/split-architecture`. נתוני `.local` וההעלאות הועברו לשורש לפני הסרת `backend/`. מסד, קבצים והעלאות לא נמחקו.
