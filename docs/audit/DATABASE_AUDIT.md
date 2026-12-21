# Database Audit

הסכמה ב־`backend/src/db/schema/index.ts`. שתי מיגרציות: `backend/migrations/0000_init.sql`, `backend/migrations/0001_project_soft_delete.sql`. לא הורצה מיגרציה ולא נפתח חיבור.

13 טבלאות.

| טבלה | מפתח | קשרים | הערות |
| --- | --- | --- | --- |
| users | id uuid | — | email ייחודי. role מחרוזת, לא enum של DB |
| subscriptions | id | userId → users cascade | tier, status, stripe ids |
| projects | id | userId → users cascade | deletedAt. אינדקסים על user, created, deleted |
| files | id | projectId cascade | path על הדיסק. אין hash |
| jobs | id | project, file set null | type, status, progress, error |
| plans | id | project, file cascade | floorsCount, scale, rawMeta jsonb |
| rooms | id | plan cascade | floorNo, area numeric, bbox jsonb |
| elements | id | plan cascade, room set null, correctedBy → users | confidence real, status |
| calculations | id | project cascade, room set null | itemKey, quantity, unitPrice, total |
| engineering_rules | id | code ייחודי | jsonConfig |
| boq_items | id | project cascade | itemNo, descriptionHe, quantity, prices. אין itemKey |
| corrections | id | element cascade, user cascade | original, corrected, action |
| revoked_tokens | jti | — | expiresAt |

אין טבלאות לבניין, דירה, מחירון, או שכבת CAD.

## Mock מול הסכמה

`frontend/src/data/seed.ts` שומר אוסף אחד ב־localStorage תחת `kammut.mock.db`. המבנה מקביל אבל לא זהה:

- סיסמה בטקסט, לא `password_hash`.
- ל־BOQ יש `itemKey` ואין טקסט תיאור שמור. התיאור נגזר מהמילון.
- אין טבלת corrections נפרדת. אישור משנה את סטטוס האלמנט בזיכרון.
- sessions הם טוקן מקומי, לא JWT.

מוכן לחיבור: פרויקטים, קבצים, jobs, חדרים, אלמנטים, BOQ, משתמשים, מנוי, כללי הנדסה. `ApiRepository` ממפה את הנתיבים.

דורש השלמה לפני שוויון התנהגות: אומדן קיר, יישוב דלתות, שמירת `itemKey` או מיפוי יציב אחרי חישוב שמוחק ויוצר שורות BOQ מחדש. בשרת מחיקה ויצירה מחדש מחליפות id, ולכן מחיר שנשמר לפי id עלול להתנתק אלא אם הקונטרולר מעתיק מחירים לפי מפתח לפני המחיקה. זה צריך אימות בקוד הקונטרולר לפני חיבור, כי `runProjectCalculations` מוחק את `boq_items` בלי להעתיק `unitPrice`.

נתונים קשיחים: `SI.json`, חדרים סינתטיים ב־Mock, כותרות ברירת מחדל ב־`visionService.ts`, גובה 2.75.

## אחרי ההרצה המקומית 15 בדצמבר 2026

הטקסט שמעל מתאר את הסכמה לפני שהמיגרציות הורצו. הוא נשאר.

המיגרציות `0000`, `0001` ו־`0002` הורצו מול PostgreSQL מקומי בלבד, פורט 5469, מסד `kammut_utf8` בקידוד UTF8. 13 טבלאות התחום קיימות, ובנוסף טבלת הרישום `schema_migrations`. ל־`boq_items` יש `item_key` שאינו ריק ואינדקס ייחודי על `(project_id, item_key)`. `unit_price` נשאר nullable. הרצה שנייה דילגה על שלושת הקבצים, ומחיר 17.5 שהוכנס לפני ההרצה השנייה נשאר. מפתחות, קשרי חוץ ואינדקסים הם אלה ש־`0000` ו־`0002` יוצרים. פירוט הבדיקה ב־`LOCAL_DATABASE_INTEGRATION_REPORT.md`.
