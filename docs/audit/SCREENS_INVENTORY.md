# Screens Inventory

המסלולים הפעילים של Flutter מוגדרים ב־`app/lib/app.dart` שורות 42–59. מסך שלא רשום שם מסומן DISCONNECTED גם אם הקובץ קיים.

## Login

- Route: `/`
- קוד פעיל: `app/lib/features/auth/login_screen.dart`, `frontend/src/features/auth/screens/login-screen.tsx`, דף `frontend/src/app/page.tsx`
- מטרה: כניסה או הרשמה.
- שדות: שם (בהרשמה), אימייל, סיסמה. ב־Web יש ערכי הדגמה ממולאים.
- כפתורים: שליחה, מעבר בין כניסה להרשמה.
- הצלחה: מעבר ל־`/projects` וטוסט. שגיאה: הודעת שרת או ״Invalid email or password״.
- נתונים: `POST /auth/login` או Mock.
- סטטוס Web: MOCK ONLY, נבדק בסשן קודם. לא הורץ דפדפן ב־audit הזה.

## Projects

- Route: `/projects`
- קוד: `project_list_screen.dart`, `frontend/src/features/projects/screens/project-list-screen.tsx`, `frontend/src/app/projects/page.tsx`
- רכיבים: כותרת, חיפוש, מיון שדה וכיוון, כרטיס פרויקט, FAB יצירה, כפתור הגדרות.
- פעולות: יצירה, פתיחה, שינוי שם, רענון.
- דיאלוג: כותרת וכתובת.
- מעברים: פרויקט, הגדרות.
- סטטוס: MOCK ONLY.

## Project shell

- Route: `/project/:id`, `/project/:id/boq` (טאב 2), `/project/:id/export` (טאב 3). טאב הניתוח הוא אינדקס 1 בלי מקטע URL.
- קוד: `project_shell_screen.dart`, `project-shell-screen.tsx`, `project-route.tsx`
- כפתורים: חזרה, תפריט פעולות (שינוי שם, מחיקה עם אישור), ארבעה טאבים, העלאה.
- מחיקה: דיאלוג אישור ואז מחיקה רכה וחזרה לרשימה.
- סטטוס: MOCK ONLY.

## Plan tab

- בתוך ה־shell, אינדקס 0.
- Flutter: `tabs/plan_tab.dart`. Web: `plan-tab.tsx` וגם `plan-viewer.tsx`.
- רכיבים: באנר התקדמות, stepper, קנבס, רשת חדרים, בחירת קובץ, וב־Web גם רשימת אלמנטים.
- פעולות: העלאה, drag-and-drop ב־Web, zoom, שינוי שם חדר, retry ל־job, אישור אלמנט, אישור צהוב, עריכת מידה כשהציון מתחת ל־70.
- Flutter הפעיל אינו מרנדר את `PlanViewerWidget`. האישור קיים רק במסך המת.
- סטטוס Web: MOCK ONLY. הקנבס והאישור עובדים מול seed, לא מול קובץ אמיתי.

## AI tab

- `tabs/ai_analysis_tab.dart`, `ai-tab.tsx`
- מציג שלבי pipeline, אחוז, שגיאה מתורגמת, retry, וכפתור הרצת חישוב כשיש תוכנית ואין חישוב רץ.
- אין צ'אט עם המודל ואין עריכת פרומפט.
- סטטוס: MOCK ONLY. הכפתור מפעיל job אמיתי בממשק ה־Mock.

## BOQ tab

- `tabs/boq_tab.dart`, `boq-tab.tsx`
- סינון קטגוריה, חיפוש תיאור, מיון, שורת כמות ואחוז, דיאלוג ״למה המספר הזה״, פירוט לפי חדר, עריכת מחיר ב־blur.
- כפתור ״נסה שוב״ כשהטעינה נכשלת.
- סטטוס: MOCK ONLY. הנוסחאות של שורות ה־seed נבדקו ביחידה. המסך עצמו לא נפתח מחדש ב־audit הזה. בסשן הקודם נפתחו סינון בטון ודיאלוג דיוק.

## Export tab

- `tabs/export_tab.dart`, `export-tab.tsx`
- כפתורים: PDF, Excel, WhatsApp. סיכומי קטגוריה.
- Flutter פותח קובץ דרך `open_filex` ומנסה `share_plus`.
- Web מוריד Blob. WhatsApp משתמש ב־Web Share או ב־`wa.me` בלי צירוף קובץ מובטח בדסקטופ.
- סטטוס: MOCK ONLY לייצור הקובץ. שיתוף הודעת WhatsApp עם קובץ: PARTIAL.

## Settings

- `/settings`
- שפה, סטטוס מנוי, קישור ניהול אם המשתמש admin, יציאה, וב־Web גם תווית mock/api.
- אין כפתור תשלום.
- סטטוס: MOCK ONLY. החלפת שפה ל־LTR נבדקה בסשן הקודם.

## Admin

- `/admin`
- Flutter: רשימת משתמשים ורשימת כללים, קריאה בלבד.
- Web: שינוי role, והעלאת JSON עם React Hook Form ו־Zod.
- סטטוס Web: MOCK ONLY, רק למשתמש admin. משתמשי הדגמה הרגיל לא רואה את הקישור.

## מסכים שאינם בנתיב

| מסך | קובץ | סטטוס |
| --- | --- | --- |
| Project detail | `project_detail_screen.dart` | DISCONNECTED. מכיל העלאה, חישוב, ומעבר ל־BOQ, וגם את Plan Viewer |
| Boq screen | `reporting/boq_screen.dart` | DISCONNECTED. ה־shell מציג `BoqTab` |
| Export screen | `reporting/export_screen.dart` | DISCONNECTED. ה־shell מציג `ExportTab` |

אין מסכי דמה ריקים ב־Web. כל כפתור במסכים הפעילים קורא למתודת repository.
