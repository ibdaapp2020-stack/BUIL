# Post Audit Fix Report

הייצוב נעשה על קוד המקור ועל ממצאי `docs/audit`. מטרת המערכת נשארה הפקת כתב כמויות מתוכנית בנייה: זיהוי בצד אחד, וחישוב דטרמיניסטי בצד השני. לא נוסף ניהול פרויקטים, DXF, BIM או 3D. Flutter ב־`app/` לא שונה. לא בוצע deploy ולא נשמרו secrets.

## בעיות שתוקנו

1. `GET /uploads` הגיש תוכניות בנייה בלי אימות. ה־static middleware הוסר.
2. `JWT_SECRET` נפל לברירת מחדל קבועה בקוד. השרת מסרב לעלות אם הסוד חסר, קצר מ־32 תווים, או אחד מערכי הדוגמה הידועים.
3. `runProjectCalculations` מחק את `boq_items` ויצר אותם מחדש בלי `unitPrice`. המחיר נשמר עכשיו לפי `itemKey` כאשר היחידה זהה.
4. ה־frontend חישב כמויות בנפרד מהשרת, בלי אומדן קיר ובלי יישוב דלתות. שני הצדדים קוראים עכשיו לאותן פונקציות ב־`@kammut/shared`.
5. העלאה במצב Mock נראתה כמו קריאה של Claude. נוסף הסבר שמדובר בנתוני בדיקה, וכותרת הניתוח במצב Mock אינה מציגה את Claude כקורא של הקובץ.
6. תלויות ה־backend חסרו. הותקנו לפי `package.json` המעודכן, ו־Jest רץ.

## קבצים

### אבטחת קבצים ו־JWT

- `backend/src/app.ts` — הוסר `express.static` על `/uploads`.
- `backend/src/services/uploadAccess.ts` — בדיקת נתיב, סוג וגודל.
- `backend/src/routes/index.ts` — `GET /projects/:projectId/files/:fileId/content`, ותשובת ההעלאה בלי נתיב דיסק.
- `backend/src/controllers/projectController.ts` — הורדה מאובטחת, הסתרת `path`, בעלות על job, ועדכון מחיר בתוך transaction.
- `backend/src/config/jwtSecret.ts` — `resolveJwtSecret`.
- `backend/src/config/index.ts` — אין סוד קבוע.
- `backend/.env.example` — `JWT_SECRET` ריק.
- `backend/src/test/env.ts` — סוד אקראי לבדיקות, לפני טעינת הקונפיגורציה.
- `backend/src/services/__tests__/jwtSecret.test.ts`
- `backend/src/services/__tests__/uploadAccess.test.ts`

### מחירים

- `backend/src/db/schema/index.ts` — `boq_items.item_key` ואינדקס ייחודי `(project_id, item_key)`.
- `backend/migrations/0002_boq_item_key.sql` — נוצר ולא הורץ.
- `backend/src/services/calculationService.ts` — קריאה ל־takeoff המשותף ושמירת מחיר בתוך `db.transaction`.
- `shared/src/calculations/prices.ts` — `indexPreservedPrices` ו־`preservedUnitPrice`.
- `frontend/src/services/mock/mock-repository.ts` — אותו שימור במצב Mock, כולל שמירת ה־id של השורה.

### מנוע משותף

- `shared/package.json`, `shared/tsconfig.json`, `shared/src/index.ts`, `shared/src/types.ts`
- `shared/src/calculations/formulas.ts`
- `shared/src/calculations/room-metrics.ts`
- `shared/src/calculations/door-counting.ts`
- `shared/src/calculations/room-input.ts`
- `shared/src/calculations/takeoff.ts`
- `shared/src/constants/boq.ts`, `shared/src/constants/SI.json`
- `shared/src/validators/numbers.ts`
- `shared/tests/engine.test.ts`
- `backend/src/services/calculationFormulas.ts`, `roomMetrics.ts`, `doorCounting.ts`, `roomInputBuilder.ts`, `boqI18n.ts` — ייצוא מחדש מהחבילה. `loadRulesFromFile` נשאר בשרת.
- `frontend/src/services/calc/formulas.ts`, `boq-i18n.ts`, `aggregate.ts`, `formulas.test.ts`
- `frontend/src/data/seed.ts`
- `frontend/next.config.ts` — `transpilePackages` ו־alias של Turbopack אל `shared/src`.
- `backend/package.json`, `frontend/package.json` וה־lockfiles — `"@kammut/shared": "file:../shared"`.
- `backend/jest.config.js` — `setupFiles` והרצת `shared/tests`.

### Mock וממשק

- `frontend/src/services/repository.ts` — `downloadPlanFile`.
- `frontend/src/services/api/api-repository.ts` — הורדה עם `Authorization` אל הנתיב החדש.
- `frontend/src/services/mock/mock-repository.test.ts`
- `frontend/src/features/projects/screens/plan-tab.tsx`
- `frontend/src/features/projects/screens/ai-tab.tsx`
- `frontend/src/locales/he.json`, `frontend/src/locales/en.json`
- `frontend/src/types/domain.ts` — `path` אופציונלי, `contentUrl`.
- `frontend/e2e/stabilization.spec.ts`, `frontend/playwright.config.ts`
- `frontend/tsconfig.json`, `frontend/eslint.config.mjs`, `frontend/.gitignore`

`docs/audit/AUDIT_REPORT.md` עודכן בלי למחוק את תיעוד המצב הקודם.

## הסבר על התיקונים

### קבצים

ההורדה דורשת `authMiddleware` ו־`projectAccessMiddleware`. השאילתה מוגבלת ל־`fileId` של אותו `projectId`. `resolveUploadFile` דוחה null byte, מקטע `..`, נתיב מחוץ ל־`uploadsDir`, סיומת שאינה pdf, png, jpg, jpeg או dwg, קובץ חסר, וגודל מעל `maxUploadSizeMb` (ברירת מחדל 50). גודל מחזיר 413, סוג מחזיר 415, וכל השאר 404 בלי לחשוף את הנתיב. `listFiles`, `getProject` ותשובת ההעלאה מחזירים `contentUrl` ולא את נתיב הדיסק. `resultPath` של job מוחזר רק אם הוא מתחיל ב־`/api/`.

ב־frontend אין הפניות ל־`/uploads`. `ApiRepository.downloadPlanFile` קורא ל־content URL עם הטוקן. ב־Mock ההורדה היא קובץ טקסט שמצהיר שזה אינו זיהוי של התוכנית. כפתור ההורדה נמצא בטאב התוכנית.

### JWT

`resolveJwtSecret` לא מכיל סוד. הוא זורק אם הערך חסר, קצר, או שווה ל־`changeme`, `changeme-use-long-random-string`, `dev-secret-change-me`, `secret`, `jwt_secret` או `jwt-secret`. זה חל גם על development וגם על production, ולכן אין מסלול עלייה עם סוד קבוע. Jest קובע `NODE_ENV=test` וסוד אקראי של 32 בתים ב־`setupFiles` לפני שמישהו מייבא את `config`. הסוד אינו ב־`NEXT_PUBLIC_*` ואינו נשלח ל־frontend. `.env.example` משאיר את `JWT_SECRET` ריק.

כל הנתיבים הפרטיים תחת `/api` כבר עברו דרך `authMiddleware`. נוסף בדיקת בעלות ב־`GET /jobs/:jobId`, שקודם החזיר job של פרויקט אחר. `updateBoqPrices` מעדכן רק שורה של אותו `projectId`. Webhook של Stripe ו־register/login נשארים ציבוריים.

### מחירים

השדה הכספי שהמשתמש עורך הוא `unitPrice`. ה־total נגזר מהכמות. אין בממשק עריכה של תיאור הסעיף. שמות חדרים ותיקוני אלמנטים יושבים בטבלאות אחרות, והחישוב אינו מוחק אותם.

לפני המחיקה נקראות שורות ה־BOQ של אותו פרויקט. מחיר נשמר רק אם כל השורות של אותו `itemKey` משתמשות באותה יחידה והמחיר סופי ואינו שלילי. יחידה שונה, או ערך לא מספרי, משמיטים את המחיר כדי שלא יידבק לסעיף בעל משמעות אחרת. האינדקס הייחודי הוא `(project_id, item_key)`, ולכן פרויקט אחר אינו חולק את המחיר. `runProjectCalculations` ו־`updateBoqPrices` רצים בתוך transaction. עדכון המחיר כותב `unitPrice` גם לשורות `calculations` של אותו מפתח, ולא כותב את סכום ה־BOQ המצטבר על כל שורת חדר.

### מנוע החישוב

`@kammut/shared` מייצא את הנוסחאות, אומדן הקיר, יישוב הדלתות, בניית הקלט מהאלמנטים, ו־`buildProjectTakeoff`. השרת נשאר מקור הסמכות כש־`NEXT_PUBLIC_DATA_SOURCE=api`. במצב Mock ה־frontend מריץ את אותה פונקציה מקומית, כי אין שרת. נוסחאות SI לא שונו: עובי תקרה 0.12 (חיצוני 0.05), גובה 2.75, פחת בלוק 0.07, בלוק פנימי 0.08, חיצוני 0.075, contingency ‏0.06, צבע 12 מ״ר לליטר בשתי שכבות כפול 1.10. דלתות וחלונות בלי contingency. בלוקים עם `Math.ceil` לפני הפחת.

שני שינויי קלט לא־תקין, בלי שינוי תוצאה למספר חוקי: שטח שאינו finite מחזיר 0 במקום NaN, ומידה לא־finite של פתח נופלת לברירת המחדל שכבר הייתה בקוד (דלת 0.9×2.1, חלון 1.2×1.4). אפס נשאר אפס.

קיר מפורש על החדר מועתק ל־`dimensions.wall_area_m2`, ולכן אומדן הקיר רץ רק כשאין שטח קיר. אלמנט מסוג column, beam, door או window מחליף את שדות ברירת המחדל של החדר לאותו סוג. דלתות אינן נסכמות לפי `doorCount` של כל חדר. `reconcileDoorCount` קובע כמות אחת לפרויקט, כמו השרת.

עבור זרע וילה הרצליה, אותו קלט במנוע המשותף נתן:

| itemKey | quantity |
| --- | ---: |
| doors | 4 |
| windows | 1 |
| concrete_columns | 0.2624 |
| concrete_beams | 0.5088 |
| concrete_slab | 11.448 |
| block15 | 1928 |
| floor_tiles | 103.79 |

הדלתות: זיהוי אחד מול חמישה חדרים ראויים למגורים (מרפסת ומסדרון לא נספרים), יחס 0.2, ולכן `round(5 × 0.7) = 4` עם `source: reconciled`. זה שונה מסכום `doorCount` הישן של ה־frontend. העמודה: אלמנט column אחד בלי מידות משתמש ב־0.3×0.3×2.75, לא ב־`numColumns: 2` של הסלון. אלה כללי השרת שהועברו, לא שינוי אחוזים.

### Mock

`NEXT_PUBLIC_DATA_SOURCE` נשאר mock אלא אם הערך הוא בדיוק `api`. אין מעבר אוטומטי. אין קריאת Claude מהדפדפן ואין תלות ב־Postgres. באנר בטאב התוכנית ובטאב הניתוח אומר שהחדרים הם נתוני דמה. כותרת הניתוח במצב Mock היא ״ניתוח לדוגמה״, והטקסט אומר שאין קריאה לקובץ ואין קריאה ל־Claude. הגדרות עדיין מציגות `Mock data`. קובץ שהשם שלו מכיל `fail` עדיין נכשל ב־`VISION_JSON_PARSE`, וההודעה כבר לא מייחסת את הכישלון ל־AI.

## אבטחת קבצים

הגישה הציבורית נסגרה. משתמש מחובר שמחזיק בפרויקט יכול להעלות, וההורדה עוברת בנתיב המאומת. משתמש אחר נעצר ב־`projectAccessMiddleware` לפני פתיחת הקובץ. Path traversal נדחה לפני `path.resolve`. הבדיקה החיה של שני משתמשים מול שרת Express לא רצה, כי היא דורשת Postgres. בדיקות היחידה כיסו נתיב תקין, `..`, קובץ מחוץ לתיקייה, סיומת אסורה, וקובץ גדול מדי.

## JWT

אין סוד בקוד ואין סוד ב־frontend. בפרודקשן ובפיתוח השרת לא עולה עם סוד חסר או לא תקין. הבדיקות מקבלות סוד אקראי נפרד. מפתח מקומי צריך להיווצר מחוץ ל־git, למשל `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, ולהיכנס ל־`backend/.env` שאינו במעקב.

## שמירת מחירים

ב־Mock, אחרי חישוב מחדש, שינוי מידות, העלאת תוכנית וריענון, המחיר 125 על ״בטון עמודים״ נשאר. בדיקת היחידה מראה שפרויקט שני לא מקבל את המחיר של הראשון. בשרת אותו כלל רץ בתוך transaction, אבל לא הורץ מול מסד. מחיר לא עובר בין פרויקטים בגלל המפתח `(project_id, item_key)` ובגלל שכל קריאה מקבלת רק את שורות הפרויקט שלה.

## מבנה המנוע

```
shared/
  calculations/   formulas, room-metrics, door-counting, room-input, takeoff, prices
  types/
  constants/      SI.json, boq
  validators/     numbers
  tests/          engine.test.ts
```

ה־backend מייבא את `dist` (CommonJS). ה־frontend ו־Vitest מייבאים את `src` דרך תנאי `import`. לפני `tsc` או Jest של השרת צריך `npm run build` בתוך `shared`.

## השוואת Frontend ו־Backend

שתי השכבות מייבאות את `calculateRoomQuantities`, `estimateWallAreaM2` ו־`reconcileDoorCount` מאותה חבילה. בדיקת Vitest השוותה את תוצאת ה־re-export של ה־frontend לתוצאת `@kammut/shared` עם `toEqual` על אותו חדר, ואת אומדן הקיר ואת יישוב הדלתות. Jest הריץ את נוסחאות השרת דרך אותו ייצוא:

- בלוק פנימי ל־30 מ״ר: `Math.ceil((30 / 0.08) * 1.07) = 402`
- תקרת בטון ל־12.5 מ״ר בעובי 0.12: 1.5 מ״ק לפני contingency
- ריצוף: שטח × 1.07
- צבע: `((קיר + תקרה) * 2) / 12 * 1.1`
- contingency: 6 אחוז, ודלתות בלי התוספת כשהדגל מכובה

קלט זהה נותן אובייקט זהה. כמות הדלתות של הווילה בזרע היא 4 בשני הצדדים, כי שניהם קוראים ל־`buildProjectTakeoff`.

## תוצאות הבדיקות

| בדיקה | תוצאה |
| --- | --- |
| `backend` `tsc --noEmit` | עבר |
| Jest `--runInBand` | 12 suites, 44 tests, עבר |
| `frontend` `tsc --noEmit` | עבר |
| `eslint . --max-warnings 0` | עבר |
| Vitest | 3 files, 13 tests, עבר |
| `next build` | עבר, 10 עמודים |
| Playwright `next start` על `127.0.0.1:3458` | 2 עברו, desktop 1280×800 ו־Pixel 5, 32.4 שניות |

Playwright הריץ בפועל: סיסמה שגויה, כניסה, יצירת פרויקט, חזרה, שינוי שם, כניסה לווילה, באנר נתוני בדיקה, סלון, רמז הקנבס, אלמנט column, פתיחת מחיר, הזנת 125, שינוי מידות העמוד ל־0.5 ו־3.2, סטטוס confirm, טאב ניתוח בלי Claude, חישוב מחדש, שמירת 125 ושינוי הכמות, העלאת PDF במצב Mock, הודעת סיום, הורדת קובץ ההודעה, קובץ `fail-plan.pdf` והודעת השגיאה, שמירת המחיר, ריענון, שמירת המחיר, הורדת PDF, `Mock data` בהגדרות, מעבר לאנגלית עם `dir=ltr`, חזרה לעברית עם `dir=rtl`, והתנתקות.

## בעיות שנותרו

- `0002_boq_item_key.sql` לא הורצה. בלי העמודה, חישוב מחדש מול Postgres הקיים ייכשל.
- מסלול ההורדה המאובטח לא נבדק ב־HTTP מול שני משתמשים.
- ה־transaction של המחיר בשרת לא רץ מול מסד.
- `CORS_ORIGIN` עדיין `*` כברירת מחדל.
- `config.databaseUrl` עדיין נופל לכתובת Postgres מקומית שכבר הייתה בקוד. `.env.example` מצביע על פורט 5432, ו־Compose מפרסם את Postgres על 5469.
- כרטיס השלבים בטאב הניתוח עדיין מציג את אנימציית הסריקה הקיימת. הטקסט מעליו אומר שזו הדגמה.
- כפתור ״נתח תוכניות״ מפעיל את חישוב הכמויות. זו ההתנהגות שהייתה במסך, והיא לא שונתה.
- `docker-compose.yml` כולל שירות `db-push` עם `drizzle-kit push --force`. הרצת Compose תפעיל אותו.
- המרת DWG עדיין דורשת `ODAFileConverter`. `isPdfVector` עדיין מחזיר false.
- Stripe, WhatsApp ו־Claude לא חוברו. Flutter לא הורץ.

## מגבלות הבדיקות

לא הופעל Postgres, Redis, Docker, מיגרציה, או קריאת Claude בתשלום. לא נבדק שרת Express חי, ולכן הרשאת הקובץ וה־transaction נבדקו בקוד ובבדיקות יחידה, לא בבקשת HTTP. Playwright בדק את מצב Mock אחרי production build. שרת הפיתוח הישן על פורט 3456 לא שימש לאימות. לא נבדק חשבון admin במסלול הדפדפן, ולא נבדקה אפליקציית Flutter.

## מוכנות לחיבור DATA

הקוד מוכן לשלב הבא, והמערכת עדיין לא מחוברת לנתונים אמיתיים. אסור להעביר את ה־frontend ל־`api` לפני שמירת `JWT_SECRET` מקומי, הרמת Postgres מקומי, והרצת המיגרציות כולל `0002`. `VISION_TEST_MODE` כבר קיים: הוא דולק כשהמשתנה הוא `true` או כש־`CLAUDE_API_KEY` ריק. `analyzePlan` מחזיר אז `getTestPlanAnalysis` בלי קריאת רשת.

פקודות לשלב הבא, שלא הורצו כאן:

```text
cd backend
# כתיבת JWT_SECRET אקראי ל-.env, מחוץ ל-git
docker compose up postgres redis
# לחבר DATABASE_URL לפורט 5469 של Compose, לא ל-5432 של קובץ הדוגמה
npx drizzle-kit push
# או להריץ את 0000_init.sql, 0001_project_soft_delete.sql, 0002_boq_item_key.sql
# VISION_TEST_MODE=true ו-CLAUDE_API_KEY ריק
npm run build
npm start
```

ב־frontend, רק אחרי שהשרת המקומי עונה:

```text
NEXT_PUBLIC_DATA_SOURCE=api
```

אין להריץ `docker compose up` בלי לשים לב ש־`db-push` רץ עם `--force`. אין להצביע את זה על מסד ייצור.

## סדר הפעולות הבא

1. ליצור `JWT_SECRET` מקומי ולהשאיר את `.env` מחוץ ל־git.
2. להרים Postgres ו־Redis מקומיים, ליישר את פורט `DATABASE_URL` ל־5469, ולהריץ את המיגרציות כולל `item_key`.
3. להפעיל את ה־API עם `VISION_TEST_MODE=true` ובלי מפתח Claude, ולהעלות תוכנית אחת.
4. לבדוק ב־HTTP שמשתמש אחר מקבל 404 על קובץ, ושמחיר שורד חישוב מחדש ב־Postgres.
5. רק אז להעביר סביבת פיתוח ל־`NEXT_PUBLIC_DATA_SOURCE=api`.
6. לחבר מפתח Claude רק אחרי שהזרימה הזו יציבה.

השלב הזה בוצע אחר כך מול מסד מקומי. `NEXT_PUBLIC_DATA_SOURCE=api` אינו הדרך: `api` הוא כינוי ל־Live והממשק מסרב לו בלי `NEXT_PUBLIC_ALLOW_LIVE=true`. מצב הבדיקה המקומי הוא `NEXT_PUBLIC_DATA_SOURCE=local`. התוצאות ב־`LOCAL_DATABASE_INTEGRATION_REPORT.md`. מפתח Claude לא חובר.
