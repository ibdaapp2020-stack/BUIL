# Kammut AI

ב־Vercel המיובא הוא ממשק ה־Next.js שבתיקיית `frontend`. הקובץ `vercel.json` בשורש מפנה אליו. ה־API וה־Flutter נשארים בריפו, אבל ה־API רץ מקומית עם PostgreSQL ו־Redis ולא כשירות ב־Vercel.

הפקת כתב כמויות מתוכניות בנייה. ברירת המחדל של הממשק היא Mock. מצב Local Test מדבר עם ה־API המקומי ו־PostgreSQL על פורט 5469. מצב Live אינו מופעל.

## דרישות

- Node.js ו־npm
- Windows PowerShell
- Docker Desktop, כשמנוע ה־containers זמין. בלי WSL המנוע לא עולה, והסקריפט מפעיל PostgreSQL ו־Redis מקומיים על אותם פורטים.

אין צורך במפתח Claude. `VISION_TEST_MODE` מחזיר זיהוי בדיקה קבוע.

## Mock

```powershell
.\scripts\start-mock.ps1
```

הממשק עולה על `http://127.0.0.1:3000`. הנתונים נשמרים בדפדפן.

## Local Test

בחלון ראשון:

```powershell
.\scripts\start-postgres.ps1
.\scripts\migrate.ps1
.\scripts\start-backend.ps1
```

Postgres מאזין על פורט 5469 ו־Redis על 6369. אם מנוע Docker רץ, הסקריפט מפעיל רק את שני השירותים האלה מתוך Compose, בלי `db-push`. אם המנוע לא רץ, אותו סקריפט מפעיל PostgreSQL ו־Redis מקומיים על אותם פורטים ושומר את הנתונים ב־`backend/.local`. מסד האפליקציה הוא `kammut_utf8` בקידוד UTF8, כדי שטקסט עברי יישמר. קובץ `backend/.env` נוצר פעם אחת עם `JWT_SECRET` אקראי ואינו נכנס ל־Git.

בחלון שני:

```powershell
.\scripts\start-frontend-local.ps1
```

הממשק עולה על `http://127.0.0.1:3010` ומציג שמדובר ב־VISION_TEST_MODE, לא בזיהוי Claude.

## בדיקות

אחרי ש־Postgres וה־API רצים:

```powershell
.\scripts\test.ps1
```

בדיקת הדפדפן מול Local Test:

```powershell
cd frontend
npx playwright test --config=playwright.local.config.ts
```

## עצירה

```powershell
.\scripts\stop.ps1
```

הפקודה עוצרת את מכולות Postgres ו־Redis ומשאירה את ה־volume. היא אינה מוחקת מסד, קבצים או העלאות. את חלונות ה־API והממשק עוצרים עם Ctrl+C.

## מיגרציות

`scripts\migrate.ps1` מריץ את `0000`, `0001` ו־`0002` רק מול `127.0.0.1:5469`. הרצה שנייה מדלגת על קובץ שכבר נרשם ב־`schema_migrations`.
