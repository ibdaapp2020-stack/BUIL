# System Overview

שם המוצר בקוד: **Kammut AI**. תיקיית העבודה נקראת `BULDING`. אין במערכת מודול לניהול בניין כהיררכיית בניינים, קומות מרובות, דירות ונכסים. יש מודול אחד של פרויקט תוכנית, שממנו מופק כתב כמויות.

## מה קיים בפועל

שלוש שכבות יושבות זו לצד זו:

| שכבה | נתיב | תפקיד | מצב |
| --- | --- | --- | --- |
| Flutter | `app/` | לקוח מקורי, מחובר ל־API | הקוד קיים. SDK של Flutter לא מותקן בסביבה הזו |
| Backend | `backend/` | Express, Drizzle, Postgres, Redis/BullMQ, Claude, Stripe | ממומש. `node_modules` לא הותקן בסביבה הזו, ולכן הבדיקות שלו לא הורצו |
| Web | `frontend/` | Next.js 16, ברירת מחדל Mock | נבדק: typecheck, ESLint, 12 unit tests, production build |

ברירת המחדל של ה־Web היא `NEXT_PUBLIC_DATA_SOURCE` שאינו `api`, כלומר `MockRepository` ב־`frontend/src/services/index.ts`. החיבור לשרת קיים ב־`ApiRepository` ואינו פעיל עד שמחליפים את משתנה הסביבה.

## מטרה מול שם

השם מרמז על מערכת כמויות לבנייה. זה תואם את מה שהקוד עושה: העלאת תוכנית, זיהוי חדרים ואלמנטים, חישוב סעיפי BOQ לפי כללי SI, והפקת PDF או Excel.

השם אינו מערכת ERP, לוח זמנים, קבלנים, או מודל תלת־ממד. אלה אינם קיימים בקוד.

## תוצר

המשתמש מקבל רשימת סעיפים עם כמות, יחידה, אחוז אמינות, ואופציונלית מחיר ליחידה. הייצוא הוא PDF או Excel. ב־Mock הקבצים נבנים בדפדפן. בשרת הם נבנים ב־`reportingService.ts` אחרי חישוב שנשמר ב־Postgres.

## שפות וממשק

עברית ברירת מחדל, כיוון RTL, ואנגלית LTR. המפתח ב־localStorage הוא `app_locale`. ערכת הנושא כהה בלבד, מוגדרת ב־`app/lib/theme/app_theme.dart` וב־`frontend/src/styles/theme.css`.

## תפקידים

`user` ו־`admin`. בשרת, `adminMiddleware` ב־`backend/src/middlewares/auth.ts` חוסם כל מי שאינו `admin`. ב־Flutter מסך הניהול מציג רשימות. ב־Web נוספו עדכון תפקיד והעלאת JSON של כללי הנדסה, כי ה־API כבר תומך בהם.
