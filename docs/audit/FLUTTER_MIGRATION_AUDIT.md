# Flutter Migration Audit

ההשוואה היא בין המסלול הפעיל ב־`app.dart` לבין `frontend/src`. קיום קובץ בעל שם דומה לא נספר כהמרה.

| ID | יכולת | Flutter פעיל | Next.js | מצב | פער | חומרה |
| --- | --- | --- | --- | --- | --- | --- |
| M01 | כניסה והרשמה | `login_screen.dart` | `login-screen.tsx` | MOCK ONLY | שרת אמיתי לא מחובר כברירת מחדל | P2 |
| M02 | רשימת פרויקטים, חיפוש, מיון, יצירה, שינוי שם | `project_list_screen.dart` | `project-list-screen.tsx` | MOCK ONLY | אין | נמוכה |
| M03 | מחיקה רכה | shell | shell | MOCK ONLY | אין בממשק | נמוכה |
| M04 | ארבעה טאבים ו־URL ל־BOQ ולייצוא | `app.dart` 52–58 | `routes.ts` | MOCK ONLY | טאב AI בלי URL, כמו במקור | נמוכה |
| M05 | העלאה עד 16, סוגים pdf/png/jpg/dwg | shell + ApiClient | plan tab | MOCK ONLY | DWG לא מומר | גבוהה כשמחברים שרת בלי ODA |
| M06 | התקדמות ו־retry | upload panels | אותו מבנה | MOCK ONLY | זמני Mock קצרים, לא 90 דקות | נמוכה |
| M07 | קנבס חדרים, zoom, שינוי שם | `plan_tab.dart` | `plan-tab.tsx` | MOCK ONLY | אין תמונת תוכנית בשניהם | בינונית |
| M08 | אישור אלמנטים | רק `ProjectDetailScreen`, לא בנתיב | `plan-viewer.tsx` בתוך הטאב | Web מחובר, Flutter מנותק | לא אבד. ב־Web זה חזר למסלול | נמוכה |
| M09 | הרצת חישוב | AI tab | AI tab | MOCK ONLY | Web לא מיישב דלתות כמו השרת | גבוהה לדיוק |
| M10 | BOQ: סינון, חיפוש, מיון, דיוק, חדרים | `boq_tab.dart` | `boq-tab.tsx` | MOCK ONLY | אין | נמוכה |
| M11 | מחיר ליחידה | קיים בתצוגה | עריכה ב־blur | MOCK ONLY | השרת מוחק מחירי BOQ בחישוב מחדש | גבוהה |
| M12 | PDF ו־Excel | הורדה מהשרת ופתיחה | הורדה מקומית | MOCK ONLY | PDF עברי ב־Mock הוא סדר ויזואלי, לא bidi מלא | בינונית |
| M13 | WhatsApp | share_plus | Web Share או wa.me | PARTIAL | בדסקטופ הקובץ לא מצורף בהכרח | בינונית |
| M14 | שפות he/en ו־RTL | ARB | JSON | נבדק בסשן קודם | אין | נמוכה |
| M15 | הגדרות ומנוי לקריאה | settings | settings | MOCK ONLY | אין Checkout בשניהם | נמוכה |
| M16 | ניהול | קריאה | גם עדכון role וכללים | Web רחב מהמקור | לא אובדן | נמוכה |
| M17 | Claude vision | דרך API | לא ב־Mock | לא הומר כהרצה | חובה לחבר DATA | קריטי להפקת אמת |
| M18 | אומדן קיר ודגלים לפי שם | שרת, לא ב־Flutter עצמו | חסר | PARTIAL | העלאה חדשה ב־Mock לא מפעילה את האומדן | גבוהה |
| M19 | מסכי detail/boq/export הנפרדים | לא בנתיב | לא שוכפלו כמסכים מתים | לא אובדן | היכולות החיות יושבות ב־shell | אין |

לא נמצאו כפתורים שהיו פעילים ב־shell והפכו לריקים ב־Web. הפערים הם חיבור נתונים, DWG, יישוב דלתות, ומחירים אחרי חישוב מחדש בשרת.
