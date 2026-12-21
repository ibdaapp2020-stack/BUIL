# חיבור מקומי למסד ולבקאנד

השלב בדק את המערכת מקצה לקצה מול PostgreSQL מקומי ושרת אמיתי, בלי Deploy, בלי מסד חיצוני ובלי קריאת Claude. מצב Mock נשאר ברירת המחדל. נוסחאות SI לא שונו. Flutter לא נמחק.

## PostgreSQL

Docker Desktop מותקן, אבל `docker info` לא הצליח: WSL אינו מותקן במחשב, ומנוע ה־containers לא עלה. לא הורצה התקנת WSL, כי היא עלולה לדרוש הפעלה מחדש.

במקום זה רץ PostgreSQL 19 מקומי על `127.0.0.1:5469`, עם נתונים ב־`backend/.local/pgdata`. Redis מקומי (Memurai) ענה `PONG` על `127.0.0.1:6369`. `DATABASE_URL` מצביע רק ל־`127.0.0.1:5469`. לא נפתח חיבור למסד אחר.

האשכול הראשון נוצר בקידוד WIN1252 בגלל שפת Windows, ולכן לא יכול לשמור עברית. הוא לא נמחק. נוצר לידו מסד `kammut_utf8` בקידוד UTF8, ו־`DATABASE_URL` מצביע אליו. `SHOW server_encoding` החזיר `UTF8`. השרת קיבל חיבורים, ו־`GET /health` החזיר 200.

`scripts/start-postgres.ps1` עדיין מעדיף את Compose כשהמנוע רץ, ומפעיל רק את `postgres` ו־`redis`, בלי `db-push`. כשהמנוע לא רץ הוא מפעיל את אותם פורטים מקומית ושומר את תיקיית הנתונים.

## Migrations

הסדר: `0000_init.sql`, `0001_project_soft_delete.sql`, `0002_boq_item_key.sql`. הרצה ראשונה הדפיסה `applied` לשלושתם. הרצה שנייה הדפיסה `already applied` לשלושתם. הרישום יושב ב־`schema_migrations`, ולכן קובץ שכבר הוחל לא רץ שוב.

לפני ההרצה השנייה הוכנס סעיף עם `unit_price` 17.5. אחריה המחיר נשאר 17.5. קובץ `0002` אינו מכיל השמה ל־`unit_price`. שורת הבדיקה הזו הוסרה יחד עם משתמש הבדיקה שנוצר עבורה. נתוני הזרימות שנבדקו אחר כך נשארו.

## 13 הטבלאות

במסד UTF8 קיימות 13 טבלאות התחום:

`users`, `subscriptions`, `projects`, `files`, `jobs`, `plans`, `rooms`, `elements`, `calculations`, `engineering_rules`, `boq_items`, `corrections`, `revoked_tokens`.

נוספה טבלת רישום אחת, `schema_migrations`. זה אינו שינוי במודל העסקי.

ל־`boq_items` יש `item_key` שאינו ריק, `unit_price` אופציונלי, ו־`project_id`. האינדקס `boq_items_project_item_key_idx` ייחודי על `(project_id, item_key)`. מפתחות ראשיים, מפתחות זרים ואינדקסים הם אלה שנוצרים ב־`0000` וב־`0002`: פרויקט שייך למשתמש, קובץ ותוכנית שייכים לפרויקט, חדר שייך לתוכנית, אלמנט שייך לתוכנית ויכול להשתייך לחדר, ושורת כתב כמויות שייכת לפרויקט.

## Backend

השרת עלה על פורט 4000 מול המסד המקומי. `JWT_SECRET` הוא ערך אקראי באורך 64 תווים הקסדצימליים בקובץ `backend/.env`. הקובץ מוחרג ב־Git. אין מפתח Claude, ו־`VISION_TEST_MODE` דולק. עובדי התור רצים בתוך התהליך ומדברים עם Redis המקומי.

`analyzePlan` חוזר מיד עם תוכנית הבדיקה הקבועה כשמצב הבדיקה דולק, לפני כל קריאה ל־Claude. אין ענף שגיאה שממשיך ל־Claude. תוכנית שנשמרה סומנה `rawMeta.source = test_mode`.

נבדקו הרשמה, התחברות, יצירת פרויקט ועריכת כותרת, העלאת PDF, שמירת הקובץ בלי נתיב דיסק בתשובה, עיבוד התוכנית, חדרים, שינוי שם חדר, תיקון מידות של עמוד, הרצת חישוב, מחיר, חישוב מחדש, וחסימת משתמש שני. הורדת הקובץ של הבעלים החזירה את ה־PDF. `GET /uploads/plans/secret.pdf` החזיר 404.

## Frontend

שלושה מצבים:

- `mock` הוא ברירת המחדל. הנתונים בדפדפן, והמסך אומר שהחדרים הם נתוני בדיקה.
- `local` מדבר רק עם `127.0.0.1` או `localhost`. ברירת הכתובת היא `http://127.0.0.1:4000/api`. המסך אומר שזה `VISION_TEST_MODE` ושהנתונים נשמרים במסד המקומי.
- `live`, וגם הכינוי הישן `api`, כבוי. `getRepository` זורק אלא אם `NEXT_PUBLIC_ALLOW_LIVE=true`. אין כתובת ייצור כברירת מחדל.

Live לא הופעל. הסקריפטים לא מפעילים אותו.

## בדיקות API והרשאות

`backend/src/services/__tests__/localDatabase.integration.test.ts` רץ מול השרת החי והמסד המקומי ועבר. הוא מסרב לרוץ אם הכתובת אינה מקומית על פורט 5469.

נצפה:

- בלי JWT: 401. JWT לא תקין: 401. JWT שתוקפו עבר: 401.
- משתמש שני קיבל 404 על הפרויקט, החדרים, אישור אלמנט, כתב הכמויות, שינוי מחיר, הורדת הקובץ ומחיקת הפרויקט.
- `GET /uploads/...` החזיר 404.

Jest מול המסד: 14 suites, 46 tests, כולל בדיקת מצב הראייה ובדיקת האינטגרציה. בלי משתנה ההפעלה של האינטגרציה, אותה בדיקה מדולגת ושאר הסוויטות נשארות.

## שמירת נתונים ומחירים

אחרי חישוב נשמרו סעיפים עם `item_key`. מחיר 400 על דלתות ומחיר 0 על בטון תקרה נשארו אחרי חישוב מחדש. צבע בלי מחיר נשאר בלי מחיר. עדכון שכלל מזהה חסר החזיר 404 ולא שינה את המחיר 400 שכבר נשמר. פרויקט שני לא קיבל את המחיר. שם החדר ותיקון האלמנט נשארו בטבלאות שלהם.

השרת הופעל מחדש דרך ts-node-dev. לפני ההפעלה מחדש ואחריה נשארה שורת דלתות עם מחיר 400. אחר כך זרימת הדפדפן הוסיפה פרויקטים נוספים; גם הם נשארו אחרי רענון והתחברות מחדש.

בפרויקט שנשמר מהדפדפן, אחרי חישוב מחדש, כמות הדלתות נשארה 7 והמחיר 250. שאר הסעיפים באותו כתב כמויות נשארו בלי מחיר.

## מנוע החישובים

בדיקת האינטגרציה קראה את החדרים והאלמנטים מ־Postgres, הריצה את `buildProjectTakeoff` מהחבילה המשותפת, והשוותה כל סעיף לתשובת ה־API. הכמויות תאמו עד שלוש ספרות אחרי הנקודה, והיחידות תאמו.

ה־frontend מייבא את אותן פונקציות מ־`@kammut/shared`. Vitest בדק שוויון של `calculateRoomQuantities` מול המימוש המשותף על אותו קלט. 3 קבצים, 13 בדיקות, עברו.

כתב הכמויות שנשמר במסד עבור תוכנית הבדיקה:

| item_key | יחידה | כמות | מחיר |
| --- | --- | --- | --- |
| block15 | יח' | 4250 | חסר |
| block20 | יח' | 497 | חסר |
| concrete_slab | מ"ק | 20.3001 | חסר |
| concrete_columns | מ"ק | 1.0494 | חסר |
| concrete_beams | מ"ק | 1.749 | חסר |
| steel_beams | ק"ג | 218.625 | חסר |
| steel_columns | ק"ג | 157.41 | חסר |
| floor_tiles | מ"ר | 176.0685 | חסר |
| wall_tiles | מ"ר | 77.5322 | חסר |
| paint | ליטר | 79.99 | חסר |
| plaster | שק | 67.93 | חסר |
| waterproofing | מ"ר | 38.192 | חסר |
| mamad_steel | ק"ג | 6618.852 | חסר |
| doors | יח' | 7 | 250 |
| windows | יח' | 5 | חסר |
| kitchen_tiles | מ"ר | 14.6602 | חסר |

ההתאמה בין המנועים מראה שהם מריצים את אותו קוד. היא אינה אישור הנדסי לנוסחאות. לא אומתו מול תקן או מול כמאי: עובי תקרה 0.12, גובה 2.75, פחת בלוקים 0.07, שטחי בלוק 0.08 ו־0.075, פחת טיח וריצוף 0.07, פחת צבע ואיטום 0.10, מקדם ממ"ד 180, מקדם ביטחון 0.06, אומדן שטח קירות, וסף יישוב הדלתות. דלתות וחלונות אינם מקבלים את מקדם הביטחון. אלה הנחות קיימות, והן לא שונו בשלב הזה.

## Playwright

Mock, מול `next start` על פורט 3458: 2 עברו, Desktop ו־Pixel 5, כולל RTL ואחר כך LTR בתוך הבדיקה. 20.1 שניות.

Local Test, מול `next dev` על פורט 3010 וה־API על 4000: 2 עברו, Desktop ב־13.3 שניות ו־Pixel 5 ב־17.9 שניות. הבדיקה נרשמה, יצרה פרויקט, שינתה את שמו, העלתה PDF, ראתה את סלון ואת הקנבס, שינתה את שם החדר, אישרה עמוד, הריצה חישוב, שמרה מחיר 250, חישבה מחדש, הורידה את קובץ התוכנית כ־PDF, ייצאה PDF, רעננה, עברה לאנגלית LTR ולעברית RTL, והתחברה מחדש וראתה את הפרויקט.

בממשק, עריכת מידות נפתחת רק לאלמנט שמתחת ל־70 אחוז. בתוכנית הבדיקה כל האלמנטים מעל 80 אחוז, ולכן הלחיצה מאשרת אותם. שינוי המידות נבדק ב־API על עמוד, ל־0.4 על 0.4 על 3, ונשמר ב־`corrections`.

## שאר הבדיקות

- Backend `tsc`: עבר, גם אחרי חשיפת `Content-Disposition`.
- Frontend `tsc`: עבר.
- ESLint `--max-warnings 0`: עבר לפני תיקון ההורדה, ושוב אחריו.
- Vitest: 3 קבצים, 13 בדיקות.
- `next build` במצב Mock: עבר, 10 עמודים.

## קבצים

עץ העבודה לא נכנס ל־commit. `backend/.env` מוחרג ואינו ברשימה. הרשימה כוללת גם את קבצי הייצוב שקדמו לשלב הזה:

- `README.md`, `scripts/`, `shared/`, `docs/`
- `backend/.env.example`, `backend/.gitignore`, `backend/README.md`, `backend/drizzle.config.ts`, `backend/jest.config.js`, `backend/package.json`, `backend/package-lock.json`
- `backend/migrations/0002_boq_item_key.sql`, `backend/scripts/`
- `backend/src/app.ts`, `backend/src/config/index.ts`, `backend/src/config/jwtSecret.ts`, `backend/src/controllers/projectController.ts`, `backend/src/db/schema/index.ts`, `backend/src/routes/index.ts`, `backend/src/test/`
- `backend/src/services/boqData.ts`, `boqI18n.ts`, `calculationFormulas.ts`, `calculationService.ts`, `doorCounting.ts`, `roomInputBuilder.ts`, `roomMetrics.ts`, `validationService.ts`, `uploadAccess.ts`
- בדיקות השרת החדשות: `jwtSecret`, `uploadAccess`, `visionTestMode`, `localDatabase.integration`
- `frontend/.gitignore`, `eslint.config.mjs`, `next.config.ts`, `package.json`, `package-lock.json`, `tsconfig.json`
- `frontend/src/config/env.ts`, `data/seed.ts`, `locales/en.json`, `locales/he.json`, `types/domain.ts`, `services/index.ts`, `services/repository.ts`
- `frontend/src/services/api/api-repository.ts`, `services/mock/mock-repository.ts`, `services/mock/mock-repository.test.ts`
- `frontend/src/services/calc/aggregate.ts`, `boq-i18n.ts`, `formulas.ts`, `formulas.test.ts`
- `frontend/src/features/projects/screens/ai-tab.tsx`, `plan-tab.tsx`, `features/settings/screens/settings-screen.tsx`
- `frontend/e2e/`, `frontend/playwright.config.ts`, `frontend/playwright.local.config.ts`

## תקלות שתוקנו בשלב הזה

- פורט ברירת המחדל של המסד יושר ל־5469, כמו Compose.
- מצב הממשק הופרד ל־Mock, Local Test ו־Live. Live אינו נפתח לבד ואינו מצביע לשרת מרוחק.
- `getBoqRows` החזיר מזהה שורה ושומר גם מחיר אפס.
- אישור אלמנט מסמן `confirm` בשני המסלולים.
- הדפדפן לא ראה את שם הקובץ בהורדה. `Content-Disposition` נחשף ב־CORS, וההורדה שומרת את השם ואת סוג הקובץ.
- Next סירב לשרת פיתוח שני באותה תיקייה, וחסם משאבי פיתוח מ־`127.0.0.1`. מצב Local Test משתמש בתיקיית build נפרדת, ו־`127.0.0.1` הותר כמקור פיתוח.
- Redis מהחבילה הניסיונית לא נשאר מאזין. הסקריפט מפעיל את Memurai ישירות על 6369.

## חסמים

- מנוע Docker לא רץ בלי WSL. הבדיקה הושלמה על PostgreSQL מקומי בפורט של Compose, לא בתוך ה־container.
- הנוסחאות לא אומתו מקצועית. הרשימה למעלה.
- Live ומפתח Claude לא הופעלו, במכוון.

## הפעלה ב־Windows

מתיקיית השורש, בחלון PowerShell אחד:

```powershell
.\scripts\start-postgres.ps1
.\scripts\migrate.ps1
.\scripts\start-backend.ps1
```

בחלון שני:

```powershell
.\scripts\start-frontend-local.ps1
```

הממשק המקומי ב־`http://127.0.0.1:3010`. Mock, בלי שרת, הוא `.\scripts\start-mock.ps1` על פורט 3000. כל הבדיקות, אחרי שהמסד וה־API רצים: `.\scripts\test.ps1`. עצירה בלי מחיקת נתונים: `.\scripts\stop.ps1`, ואחר כך Ctrl+C בחלונות ה־API והממשק.

## Claude אמיתי

אפשר להתקדם לשלב בדיקה עם Claude אמיתי. השלב הזה לא עושה אותו. כדי להתחיל אותו צריך מפתח, כיבוי של `VISION_TEST_MODE`, ואישור מפורש להוצאה. עד אז השרת נשאר במצב הבדיקה ואינו קורא ל־Claude גם כשעיבוד נכשל.
