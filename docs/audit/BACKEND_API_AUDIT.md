# Backend API Audit

הבסיס: `/api`. בריאות: `GET /health` בלי אימות, `app.ts` שורות 46–53. קבצים סטטיים: `GET /uploads/*` בלי אימות, שורה 58.

כל ה־routes למטה דורשים `Authorization: Bearer` חוץ מ־register, login, ו־webhook. פרויקט דורש גם בעלות והיעדר `deletedAt`. ולידציה עיקרית היא בדיקות ידניות בקונטרולרים, לא סכמת Zod על כל הגוף. Zod מותקן בשרת.

| Method | URL | תפקיד | הרשאה | טבלאות | Frontend |
| --- | --- | --- | --- | --- | --- |
| POST | `/auth/register` | משתמש ו־hash | ציבורי | users, subscriptions | Flutter, Web |
| POST | `/auth/login` | JWT | ציבורי | users | כן |
| GET | `/auth/me` | המשתמש הנוכחי | user | users | כן |
| POST | `/auth/logout` | ביטול jti | user | revoked_tokens | כן |
| POST | `/projects` | יצירה | user | projects | כן |
| GET | `/projects` | רשימה | user | projects | כן |
| GET | `/projects/:id` | פרויקט, תוכניות, קבצים | בעלים | projects, plans, files | כן |
| PUT | `/projects/:id` | כותרת וכתובת | בעלים | projects | כן |
| DELETE | `/projects/:id` | מחיקה רכה | בעלים | projects | כן |
| GET | `/projects/:projectId/files` | קבצים | בעלים | files | כן |
| POST | `/projects/:projectId/upload` | קובץ אחד בשדה `file` | בעלים | files, jobs | כן, Web שולח אחד־אחד |
| POST | `/projects/:projectId/upload-batch` | עד 16 בשדה `files` | בעלים | files, jobs | Flutter |
| GET | `/jobs` | אצווה לפי ids | user | jobs | כן |
| GET | `/jobs/:jobId` | סטטוס | user | jobs | כן |
| POST | `/projects/:projectId/jobs/:jobId/retry` | vision מחדש | בעלים | jobs | כן |
| GET | `.../plan/:planId/rooms` | חדרים | בעלים | rooms | כן |
| PUT | `.../rooms/:roomId` | שם | בעלים | rooms | כן |
| GET | `.../elements` | אלמנטים | בעלים | elements | Web כן. Flutter shell לא |
| POST | `.../elements/:elementId/confirm` | אישור או עריכה | בעלים | elements, corrections | Web כן. Flutter רק מסך מת |
| POST | `.../elements/batch-confirm` | אישור צהוב | בעלים | elements, corrections | אותו פער |
| POST | `.../calc/run` | תור חישוב | בעלים | jobs | כן |
| GET | `.../calculations` | שורות גולמיות | בעלים | calculations | ה־Web משתמש ב־BOQ |
| PUT | `.../boq/prices` | `{ items: [{ id, unitPrice }] }` | בעלים | boq_items, calculations | כן |
| GET | `.../boq` | שורות מתורגמות | בעלים | boq_items | כן |
| GET | `.../export/pdf` | קובץ | בעלים | boq_items | כן במצב API |
| GET | `.../export/excel` | קובץ | בעלים | boq_items | כן במצב API |
| POST | `.../export/send-whatsapp` | מכניס job, לא שולח הודעה | בעלים | jobs | אף מסך לא קורא |
| POST | `/subscriptions/create` | Stripe Checkout | user | subscriptions | אין כפתור |
| GET | `/subscriptions/me` | סטטוס | user | subscriptions | מסך הגדרות |
| POST | `/webhooks/stripe` | חתימת Stripe, raw body | חתימה | subscriptions | לא |
| GET | `/admin/users` | רשימה | admin | users | כן |
| PUT | `/admin/users/:id` | role | admin | users | Web כן. Flutter לא |
| GET | `/admin/engineering_rules` | רשימה | admin | engineering_rules | כן |
| POST | `/admin/engineering_rules` | קובץ JSON | admin | engineering_rules | Web כן. Flutter לא |
| POST | `/internal/convert-dwg` | המרת נתיב בשרת | admin | אין | לא מהאפליקציה |
| POST | `/internal/run-vision-job` | הרצת job | admin | jobs, plans, rooms, elements | worker פנימי |

36 פעולות תחת `/api`, ועוד `/health`.

פעיל פירושו שהקוד רשום ומחובר לשירות. אף endpoint לא הורץ מול Postgres בבדיקה הזו. סטטוס כולל: IMPLEMENTED, לא VERIFIED WORKING מול שרת חי.

`GET /jobs/:jobId` בודק משתמש מחובר. צריך לוודא בקונטרולר שה־job שייך למשתמש. אם הבדיקה חסרה, משתמש יכול לקרוא job של אחר לפי UUID. זה פער לבדיקה לפני חיבור DATA, לא כשל שהודגם.

## אחרי הבדיקה המקומית 15 בדצמבר 2026

הטבלה שמעל מתעדת את הקוד כפי שנקרא בביקורת. שתי שורות בה כבר אינן מצב הריצה:

- `GET /uploads/*` אינו נתיב ציבורי. בקשה אליו החזירה 404.
- הורדת קובץ היא `GET /api/projects/:projectId/files/:fileId/content`. משתמש שאינו הבעלים קיבל 404. הדפדפן הוריד את ה־PDF בשם המקורי אחרי ש־`Content-Disposition` נחשף ל־CORS.

`GET /jobs/:jobId` בודק בעלות על הפרויקט של ה־job. נבדקו גם בקשה בלי JWT, JWT לא תקין ו־JWT שפג תוקפו: כולן 401. `POST /auth/register` ו־`POST /projects` נבדקו מול המסד המקומי. `VISION_TEST_MODE` החזיר `rawMeta.source = test_mode` בלי קריאת Claude. פירוט ב־`LOCAL_DATABASE_INTEGRATION_REPORT.md`.
