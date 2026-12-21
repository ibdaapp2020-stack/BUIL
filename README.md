# Kammut AI

פרויקט Next.js אחד בשורש הריפו. הממשק וה־API רצים יחד. ברירת המחדל היא Mock, והנתונים נשמרים בדפדפן. אין צורך במפתח Claude.

המבנה המקורי עם `frontend/` ו־`backend/` נשמר בענף `archive/split-architecture`. אפליקציית Flutter נשמרה ב־`flutter/`, כי Next.js משתמש בתיקייה `src/app` לניתוב.

## הפעלה

```powershell
npm install
npm run dev
```

המערכת עולה על `http://127.0.0.1:3000` במצב Mock, בלי שרת API נפרד.

אפשר גם:

```powershell
.\scripts\start-mock.ps1
```

## Local Test

```powershell
.\scripts\start-postgres.ps1
.\scripts\migrate.ps1
.\scripts\start-frontend-local.ps1
```

Postgres מאזין על פורט 5469 ו־Redis על 6369. הנתונים נשמרים ב־`.local`. קובץ `.env.local` נוצר פעם אחת ואינו נכנס ל־Git. הממשק וה־API עולים יחד על `http://127.0.0.1:3010`. `VISION_TEST_MODE` מחזיר זיהוי בדיקה קבוע.

## בדיקות

```powershell
.\scripts\test.ps1
```

## עצירה

```powershell
.\scripts\stop.ps1
```

הפקודה עוצרת את Postgres ו־Redis ומשאירה את הנתונים. היא אינה מוחקת מסד, קבצים או העלאות.
