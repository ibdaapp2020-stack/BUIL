# דוח המרה — Kammut AI ל־Web

ההמרה הושלמה. אפליקציית Flutter ב־`app/` ושרת ה־API ב־`backend/` לא נמחקו ולא שונו. המערכת החדשה רצה מול נתוני בדיקה, בלי מסד נתונים.

## מבנה

```
frontend/
  src/app/                  ניתוב App Router בלבד
  src/components/ui/        כפתור, דיאלוג, טוסט
  src/components/shared/    כותרת, טאבים, קנבס תוכנית, מצבי ריק/שגיאה
  src/layouts/              סשן והגנת מסכים
  src/features/*/screens/   המסכים (לא src/pages — מתנגש עם Pages Router)
  src/hooks/
  src/services/             ממשק אחיד, Mock, ו־API client
  src/services/calc/        נוסחאות SI, תרגום כתב כמויות, דיוק
  src/store/                Zustand: שפה, משתמש, טוסט, דיאלוג
  src/types/
  src/utils/
  src/data/                 seed וכללי SI
  src/config/
  src/styles/
  src/locales/              he.json ו־en.json מתוך קבצי ה־ARB
  public/fonts/             DejaVu לייצוא PDF
```

המסכים מקבלים נתונים רק דרך `AppRepository`. החלפת Mock ב־API לא דורשת שינוי מסך.

## מסכים שהומרו

- התחברות והרשמה
- רשימת פרויקטים, כולל חיפוש ומיון
- מעטפת פרויקט: תוכנית, ניתוח AI, כתב כמויות, ייצוא
- קנבס חדרים עם גרירה וזום
- אימות אלמנטים, אישור מהיר, ועריכת מידות
- הגדרות, שפה, מנוי, יציאה
- ניהול: משתמשים וכללי הנדסה

## פונקציות שהומרו

- CRUD לפרויקטים, כולל מחיקה רכה
- שינוי שם פרויקט וחדר, עם דיאלוג אישור למחיקה
- העלאת עד 16 קבצים מהסוגים PDF, PNG, JPG, JPEG, DWG, עם התקדמות וניסיון חוזר
- קובץ שהשם שלו מכיל `fail` נכשל עם `VISION_JSON_PARSE`, כדי לבדוק את מסלול השגיאה
- חישוב כמויות לפי נוסחאות SI, כולל פחת ורזרבה
- סינון קטגוריות, חיפוש, מיון, פירוט לפי חדר, ומחירון
- ייצוא PDF ו־Excel להורדה
- שיתוף: Web Share כשאפשר, אחרת הורדה ו־`wa.me`
- עברית מימין לשמאל ואנגלית משמאל לימין
- מצבי טעינה, ריק, שגיאה, טוסט ודיאלוג

## השוואה למקור

מיפוי מלא נמצא ב־`MIGRATION_MAP.md`.

זרימת העבודה זהה: התחברות, תיקיית פרויקטים, ארבעה טאבים, שינוי שם בלחיצה ארוכה/כפתור, מחיקה מתפריט, והעלאה מטאב התוכנית. עיצוב כהה עם אותו כחול (`#007AFF`) ורקע (`#0A1128`).

`ProjectDetailScreen`, `BoqScreen` ו־`ExportScreen` לא היו בנתיב הפעיל של Flutter אחרי המעבר ל־shell. היכולות שלהם — צינור שלבים, בחירת תוכנית, אימות אלמנטים, עמודות מחיר וייצוא — נמצאות בתוך ה־shell.

## בדיקות שבוצעו

| בדיקה | תוצאה |
| --- | --- |
| `npx tsc --noEmit` | עבר |
| `npx eslint . --max-warnings 0` | עבר |
| `npx vitest run` | 12 בדיקות ב־3 קבצים עברו |
| `npx next build` | עבר. 10 עמודים, כולל `/`, `/projects`, `/project/[id]`, `/boq`, `/export`, `/settings`, `/admin` |
| התחברות `u@test.com` | עבר. טוסט «ברוך שובך!» ומעבר לרשימה |
| פרויקט הדוגמה «וילה הרצליה» | 7 חדרים, קנבס, ואלמנטים door/window/column/wall |
| כתב כמויות | שורות בעברית, למשל בלוק 15 ס״מ 1,928 יח׳ |
| סינון בטון | נשארו 3 שורות בטון בלבד |
| דיאלוג דיוק | נפתח עם נימוק הנוסחה ורזרבת 6% |
| ייצוא | סיכום בטון, בלוקים, ברזל וריצוף, וכפתורי PDF, Excel ו־WhatsApp |
| שפה | מעבר לעברית RTL ואנגלית LTR |
| מובייל 390px | אין גלילה אופקית. הטאבים והחדרים נשארים נגישים |

בדיקות ה־unit מכסות את נוסחאות SI, סיווג כתב כמויות, קודי שגיאת vision, מיפוי הטאבים, ואת מחזור החיים של ה־Mock: התחברות, יצירה, חיפוש, שינוי שם, מחיקה רכה, אישור אלמנט, חישוב, מחיר, העלאה, כשל מכוון, חסימת admin, וקבצי PDF (`%PDF`) ו־Excel (`PK`).

## תלויות

Runtime: Next.js 16.5.1, React 19.3.1, TypeScript strict, Tailwind CSS 4.3.3, Zustand 5, React Hook Form 7, Zod 4, Lucide, pdf-lib, @pdf-lib/fontkit.

פיתוח: ESLint 10 עם eslint-config-next ו־Prettier, Vitest 5, Vite 8.

## מגבלות — לא סומנו כהמרה מלאה

1. **Claude Vision.** ב־Mock ההעלאה יוצרת חדרים סינתטיים אחרי job קצר. קריאת תוכנית אמיתית רצה רק ב־worker של ה־backend.
2. **המרת DWG.** הדפדפן לא מריץ את `dwgConverter`. ב־Mock הקובץ מתקבל והתוכנית מסומנת `dwgConversion: simulated`. ההמרה האמיתית נשארת בשרת.
3. **פתיחת קובץ.** `open_filex` הוחלף בהורדה בדפדפן.
4. **WhatsApp.** במובייל עם Web Share אפשר לצרף את ה־PDF. בדסקטופ בלי Share לקבצים המערכת מורידה את הקובץ ופותחת `wa.me` עם הטקסט. אי אפשר לכפות את אפליקציית WhatsApp כמו `share_plus`. נקודת ה־API `/export/send-whatsapp` במקור רק פותחת job ואינה נקראת ממסך Flutter.
5. **PDF עברי.** ב־Mock הטקסט מצויר עם DejaVu בסדר ויזואלי. זה לא מעצב bidi מלא כמו מחולל ה־PDF של השרת. במצב API הקובץ מגיע מהשרת.
6. **Stripe Checkout.** לא היה כפתור במסך המקורי. מוצג סטטוס המנוי בלבד.
7. **זמני polling.** ב־Mock ניתוח וחישוב מסתיימים תוך כשתי שניות. מול API נשמר polling אמיתי מול `/jobs`.

עדכון תפקיד משתמש והעלאת JSON של כללי הנדסה קיימים ב־API. במסך Flutter הרשימה הייתה לקריאה. ב־Web שתי הפעולות עובדות מול ה־Mock, ורק למנהל.

## הפעלה

```powershell
cd c:\IBDA\BULDING\frontend
npm install
npm run dev
```

נפתח ב־http://localhost:3000 (או בפורט שהשרת מדפיס).

בדיקות:

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

התחברות: `u@test.com` / `P@ssw0rd`. מנהל: `admin@test.com` / `P@ssw0rd`.

נתוני הבדיקה נשמרים ב־`localStorage` במפתח `kammut.mock.db`. אין שם סיסמאות אמיתיות, רק סיסמאות הדגמה. מחיקת המפתח מחזירה את פרויקט הווילה.

## חיבור עתידי ל־backend

אין לשנות את סכמת Drizzle בשלב הזה. `backend/` נשאר כפי שהוא.

1. להריץ את ה־API הקיים (Postgres ו־Redis כפי שמוגדר ב־`backend`).
2. לאפשר ב־CORS את כתובת ה־frontend.
3. ליצור `frontend/.env.local`:

```
NEXT_PUBLIC_DATA_SOURCE=api
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api
```

4. להפעיל מחדש את `npm run dev`.

הטוקן נשמר ב־`localStorage` תחת `token`, כמו באפליקציית Flutter. `ApiRepository` קורא לאותם נתיבים: auth, projects, upload, jobs, rooms, elements, calc, boq, export, subscriptions, admin.

Vision, המרת DWG, תור BullMQ, Stripe webhook ומסד הנתונים נשארים באחריות השרת. המסכים לא ניגשים ל־Postgres.
