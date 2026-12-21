# Architecture Audit

הממצאים מתועדים בלבד. לא בוצע refactor.

## Frontend

`frontend/src/app` הוא הנתב היחיד. המסכים ב־`src/features/*/screens`. אין `src/pages`, כדי לא להפעיל את Pages Router.

הפרדה בפועל:

- תצוגה: screens, `components/ui`, `components/shared`.
- מצב: Zustand ל־auth, locale, toast, dialog. מצב הפרויקט ב־`useProjectWorkspace`, לא ב־store גלובלי.
- נתונים: `AppRepository`. מסכים לא קוראים `fetch` בעצמם.
- חישוב: `services/calc`, אבל אומדן הקיר וספירת הדלתות של השרת לא הועברו.
- i18n: `locales/he.json` ו־`en.json`, 151 מפתחות שמקורם ב־ARB.

קבצים גדולים יחסית: `mock-repository.ts` (כ־830 שורות, גם אחסון וגם סימולציית jobs), `visionService.ts` (פרומפט ארוך), `project_shell_screen.dart`. אין קובץ יחיד שמחזיק את כל המערכת.

כפילות מכוונת: נוסחאות SI ומילון BOQ קיימים גם בשרת וגם ב־Web. שינוי באחד לא משנה את השני.

לא בשימוש בניווט Flutter: `ProjectDetailScreen`, `BoqScreen`, `ExportScreen`. הקוד שלהם חי. ה־shell החליף אותם.

תלויות Web בשימוש: Next, React, Tailwind, Zustand, React Hook Form, Zod, Lucide, pdf-lib. אין ספריית UI חיצונית נוספת.

TypeScript strict של ה־frontend עבר `tsc --noEmit` בבדיקה הזו. השרת לא עבר קומפילציה כאן כי החבילות לא מותקנות.

## Backend

שכבות: routes דקות, controllers, services, Drizzle schema. ה־upload של קובץ בודד כתוב inline ב־`routes/index.ts` ולא בקונטרולר. workers נפרדים ל־vision, calc, export.

תור: BullMQ על Redis. `config.noCaching` מצהיר ש־Redis אינו cache לתוצאות.

## חוסר עקביות

- ה־Web מחשב BOQ מקומית. השרת מחשב אחרי persistence ומיישב דלתות גלובלית.
- אימות אלמנטים מחובר ב־Web ובקוד Flutter המת, לא ב־shell הפעיל.
- סיסמת Mock בטקסט מול bcrypt בשרת.
- `boq_items` בשרת אין `itemKey`. ב־Mock יש. עדכון מחיר בשרת הוא לפי `id`.
