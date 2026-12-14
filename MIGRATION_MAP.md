# מיפוי המרה — Kammut AI (BULDING)

המערכת המקורית נשארת במקום: אפליקציית Flutter ב־`app/` ושרת ה־API ב־`backend/`.  
המערכת החדשה יושבת ב־`frontend/` ואינה מוחקת או דורסת קבצים קיימים.

לא היה מאגר Git בשורש הפרויקט. לפני ההמרה נשמר עותק מקור ב־`legacy/kammut-source-snapshot.zip` (קוד מקור בלבד, בלי `node_modules` ובלי תוצרי build של Flutter).

`src/pages` לא נוצר. ב־Next.js התיקייה הזו מפעילה את Pages Router. מסכי התצוגה יושבים תחת `src/features/*/screens`, והניתוב היחיד הוא `src/app`.

## מסכים וניתוב

| Flutter | Web |
| --- | --- |
| `LoginScreen` `/` | `src/features/auth/screens/login-screen.tsx` → `/` |
| `ProjectListScreen` `/projects` | `src/features/projects/screens/project-list-screen.tsx` → `/projects` |
| `ProjectShellScreen` `/project/:id` | `project-shell-screen.tsx` → `/project/[id]` |
| נתיב `/project/:id/boq` (טאב 2) | `/project/[id]/boq` |
| נתיב `/project/:id/export` (טאב 3) | `/project/[id]/export` |
| `PlanTab` | `plan-tab.tsx` |
| `AiAnalysisTab` | `ai-tab.tsx` |
| `BoqTab` + עמודות המחיר מ־`BoqScreen` | `boq-tab.tsx` |
| `ExportTab` + `ExportScreen` | `export-tab.tsx` |
| `PlanViewerWidget` (אימות אלמנטים) | `plan-viewer.tsx` בתוך טאב התוכנית |
| `ProjectDetailScreen` | לא נתיב נפרד גם במקור. הצינור, בחירת תוכנית, ההעלאה והצופה שולבו בטאב התוכנית |
| `SettingsScreen` `/settings` | `settings-screen.tsx` → `/settings` |
| `AdminScreen` `/admin` | `admin-screen.tsx` → `/admin` |

## פעולות עסקיות

| פעולה במקור | שכבת Web |
| --- | --- |
| התחברות, הרשמה, שחזור סשן, יציאה | `AppRepository.login/register/me/logout/restoreSession` |
| יצירה, רשימה, שינוי שם, מחיקה רכה של פרויקט | `createProject`, `listProjects`, `updateProject`, `deleteProject` |
| חיפוש ומיון פרויקטים | `ProjectQuery` על `listProjects` |
| העלאת PDF/PNG/JPG/DWG, עד 16 קבצים, התקדמות לכל קובץ | `uploadFiles` |
| ניתוח (vision job), ניסיון חוזר, polling | `getJob`, `getJobs`, `retryVisionJob` |
| חדרים: תצוגת קנבס, שינוי שם | `listRooms`, `updateRoom`, `FloorPlanCanvas` |
| אלמנטים: אישור, אישור אצווה לצהובים, עריכת מידות מתחת ל־70% | `confirmElement`, `batchConfirm` |
| הרצת חישוב SI וכתב כמויות | `runCalc` + `calculateRoomQuantities` |
| סינון קטגוריה, חיפוש, מיון, פירוט לפי חדר, אחוז דיוק | `getBoq` + `boq-tab.tsx` |
| עדכון מחירי יחידה | `updateBoqPrices` |
| ייצוא PDF ו־Excel, שיתוף | `downloadExport` |
| מנוי (תצוגת סטטוס) | `getSubscription` |
| ניהול: רשימת משתמשים, כללי הנדסה | `listUsers`, `updateUser`, `listEngineeringRules`, `uploadEngineeringRules` |
| שפה he/en ו־RTL/LTR | `useLocaleStore` + `src/locales/he.json`, `en.json` |

## חישובים

הנוסחאות הועתקו מ־`backend/src/services/calculationFormulas.ts`, כולל פחת, רזרבה, דלתות, חלונות, ממ״ד, בלוקים, בטון, פלדה, ריצוף, צבע, טיח ואיטום.  
תיאורי הפריטים והיחידות הועתקו מ־`boqI18n.ts`.  
נימוקי הדיוק לכל שורה הועתקו מ־`itemAccuracy.ts`.  
כללי SI נטענים מאותו JSON: `src/data/engineering-rules/SI.json`.

במצב Mock החישוב רץ בדפדפן על חדרי הבדיקה. במצב API אותם מסכים קוראים ל־`POST /projects/:id/calc/run` והתוצאה מגיעה מהשרת הקיים.

## הרשאות

| תפקיד | מה מותר |
| --- | --- |
| אורח | מסך התחברות והרשמה בלבד |
| `user` | הפרויקטים שלו, הגדרות, מנוי |
| `admin` | כל הנ״ל וגם `/admin` |

משתמשי בדיקה: `u@test.com` (user) ו־`admin@test.com` (admin). סיסמה לשניהם: `P@ssw0rd`. אלה אותם פרטי בדיקה שמופיעים מראש במסך ההתחברות של Flutter.

## נתונים

ברירת המחדל היא Mock. אין חיבור למסד, אין Firebase ואין Supabase, ולא הורצו migrations.

החלפה עתידית ל־API הקיים:

```
NEXT_PUBLIC_DATA_SOURCE=api
NEXT_PUBLIC_API_BASE_URL=https://buildquant.expertivia.net/api
```

`ApiRepository` מממש את אותו ממשק `AppRepository` ומכסה את נתיבי `backend/src/routes/index.ts`. המסכים לא משתנים.

## מה לא זהה אחד־לאחד

| יכולת | מצב ב־Web |
| --- | --- |
| Claude Vision על קובץ אמיתי | ב־Mock נוצרים חדרים סינתטיים אחרי ה־job. הניתוח האמיתי נשאר ב־worker של ה־backend |
| המרת DWG | ב־Mock מסומנת כ־`dwgConversion: simulated`. ההמרה האמיתית היא `dwgConverter` בשרת |
| `open_filex` | הורדה בדפדפן |
| שיתוף WhatsApp דרך `share_plus` | Web Share כשהדפדפן תומך בקבצים, אחרת הורדת PDF ופתיחת `wa.me` עם הטקסט |
| PDF עברי של השרת (pdfkit) | ב־Mock נוצר PDF עם DejaVu וסדר ויזואלי. ב־API מתקבל קובץ השרת |
| Stripe Checkout | לא היה כפתור במסך Flutter. ב־Web מוצג סטטוס המנוי, כמו במקור |
| עדכון תפקיד והעלאת כללי הנדסה | קיימים ב־API. במסך Flutter הרשימה הייתה לקריאה בלבד. ב־Web הפעולות עובדות מול ה־Mock |
