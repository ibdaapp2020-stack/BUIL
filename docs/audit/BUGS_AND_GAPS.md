# Bugs and Gaps

רק פערים שנראו בקוד. לא תוקן דבר.

| ID | חומרה | ממצא | ראיה |
| --- | --- | --- | --- |
| G01 | P0 לדיוק אחרי חיבור | חישוב מחדש בשרת מוחק `boq_items` ויוצר אותם בלי `unitPrice` | `calculationService.ts` 146–147 ו־234–242 |
| G02 | P0 לפני production | קבצי `/uploads` ציבוריים, וסוד JWT נופל לערך קבוע | `app.ts` 58, `config/index.ts` |
| G03 | P1 | Web לא מריץ `estimateWallAreaM2` ולא `reconcileDoorCount` | `aggregate.ts` מול `roomInputBuilder.ts` ו־`doorCounting.ts` |
| G04 | P1 | Mock vision לא קורא קובץ. כל העלאה מוצלחת מייצרת אותם חדרים סינתטיים | `materializeVision` |
| G05 | P1 | DWG דורש ממיר חיצוני. `isPdfVector` מחזיר false | `dwgConverter.ts` |
| G06 | P1 | PDF ל־vision נחתך ל־12 עמודים | `visionPayloadPrep.ts` `MAX_PDF_PAGES` |
| G07 | P1 | אין הצגת דפי התוכנית, אין כיול, אין DXF, אין 3D | חיפוש בקוד |
| G08 | P2 | Flutter Plan Viewer לא מחובר ל־shell | `app.dart` מול `project_detail_screen.dart` |
| G09 | P2 | `send-whatsapp` ו־Checkout לא מחוברים לכפתור | routes מול המסכים |
| G10 | P2 | כפילות נוסחאות בין שרת ל־Web | שני קבצי formulas |
| G11 | P2 | ל־`boq_items` אין `itemKey`, אז אי אפשר לשמר מחיר יציב אחרי יצירה מחדש בלי עמודה נוספת | schema |
| G12 | P3 | PDF עברי ב־Mock אינו מעצב bidi | `frontend/src/services/export/files.ts` |
| G13 | P3 | vitest מזהיר ש־`vitest.config.ts` נטען כ־CommonJS | פלט הריצה |
| G14 | לא אומת | ייתכן ש־`GET /jobs/:jobId` לא בודק בעלות | יש לסרוק את `getJob` לפני חיבור |

G01 הוא באג התנהגותי בשרת, לא במסך ה־Mock. ה־Mock שומר מחיר לפי `itemKey`.
