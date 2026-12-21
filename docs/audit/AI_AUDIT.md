# AI Audit

ספק יחיד: Anthropic Claude. אין OpenAI, אין Google Vision, ואין מנוע OCR נפרד. הקריאה נמצאת ב־`backend/src/services/visionService.ts`. המודל: `CLAUDE_VISION_MODEL`, ברירת מחדל `claude-opus-4-6` (`config/index.ts` שורה 22). Timeout של הלקוח: 300 שניות. פלט מקסימלי: 16,384 טוקנים.

בדיקה זו לא קראה ל־API ולא קראה ערכי מפתחות.

## מסלול אמיתי בשרת

1. העלאה יוצרת job.
2. `visionWorker.ts` קורא `processVisionJob`.
3. אם `VISION_TEST_MODE=true` או שאין `CLAUDE_API_KEY`, `analyzePlan` מחזיר `getTestPlanAnalysis` בלי קריאת רשת. סטטוס: ממומש ומחובר, אבל במצב בדיקה.
4. אחרת `prepareVisionContent`: PDF קטן מ־4MB נשלח כמסמך. PDF גדול עובר `pdftoppm` ב־150 DPI, עד 12 עמודים (`-l 12`), ואז `sharp` דוחס. תמונות נדחסות.
5. `messages.create` עם פרומפט `VISION_PROMPT` (שורות 38–116). הפרומפט דורש JSON של metadata, rooms, elements.
6. אם ה־JSON שבור, נשלחת בקשת תיקון אחת עם `JSON_REPAIR_PROMPT`.
7. `parseVisionJsonObject` מנקה גדרות Markdown, פסיקים עודפים, וסוגר סוגריים חתוכים.
8. החדרים והאלמנטים נשמרים. כותרת הפרויקט עשויה להתעדכן מ־`projectNamingService`.

שגיאות יציבות: `VISION_JSON_PARSE`, `VISION_TRUNCATED`, `VISION_EMPTY`, `VISION_NO_RESPONSE`, `VISION_REQUEST_TOO_LARGE`, `VISION_RATE_LIMIT`, `VISION_FAILED`. Flutter מתרגם אותן ב־`job_error_messages.dart`. ה־Web עושה זאת ב־`humanizeJobError`.

Retry: `POST /projects/:projectId/jobs/:jobId/retry` וגם כפתור בממשק. אין תקציב עלות, אין מונה טוקנים, ואין תקרת הוצאה. ההגבלה היא גודל קובץ (50MB ברירת מחדל), 16 קבצים, 12 עמודי PDF, ו־rate limit כללי של Express.

## ולידציה ותיקון אדם

`confidenceToStatus`: מעל 90 auto, 70–89 דורש אישור, מתחת ל־70 ידני. המשתמש מאשר, מאשר אצווה צהובה, או עורך רוחב וגובה. התיקון נשמר ב־`corrections` בשרת. אמינות סעיף BOQ נבנית ב־`itemAccuracy.ts` ומפורטת ב־`buildItemAccuracy`: מקור השטח, פחת, וספירת דלתות. זה טקסט הסבר, לא מודל הסתברות נפרד.

## מה ה־AI לא עושה

הוא לא מחשב בלוקים, בטון, או מחירים. הוא לא מכייל קנה מידה מול מדידה של המשתמש. הוא לא קורא שכבות DWG. `isPdfVector` מחזיר תמיד `false`.

## Web

`MockRepository.materializeVision` כותב חדרים ואלמנטים קבועים ומסמן `source: mock-vision`. קובץ שהשם שלו מכיל `fail` נכשל עם `VISION_JSON_PARSE`. אין קריאת Claude מהדפדפן. `ApiRepository` רק פותח jobs וממתין ל־`/jobs`. סטטוס Web: MOCK ONLY. סטטוס שרת עם מפתח: ממומש ומחובר, ולא הורץ בבדיקה הזו. סטטוס שרת בלי מפתח: מחובר למצב בדיקה סינתטי.

## Stripe

אינו AI. `stripeService.ts` יוצר Checkout ומטפל ב־webhook. אין כפתור Checkout ב־Flutter או ב־Web.
