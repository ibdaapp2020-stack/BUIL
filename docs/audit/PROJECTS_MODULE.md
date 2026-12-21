# Projects Module

## יצירה

Flutter: דיאלוג כותרת מ־`project_list_screen.dart`, קריאה ל־API.  
Web: אותו דיאלוג דרך `dialog-store`, ואז `repository.createProject`.  
שרת: `POST /projects` ב־`projectController.createProject`. שדות: `title`, `address` אופציונלי, `language` ברירת מחדל `he`, `engineeringCode` ברירת מחדל `SI`.

## עריכה

אפשר לשנות כותרת וכתובת. אין עריכת תאריך, סטטוס ביצוע, או תקציב. `PUT /projects/:id`. ב־Web השינוי מגיע מתפריט הפעולות של ה־shell וגם מלחיצה ארוכה ברשימה, בהתאם למסך Flutter.

## מחיקה

`DELETE /projects/:id` אינו מוחק שורות. `softDeleteOwnedProject` ב־`projectAccessService.ts` ממלא `deletedAt`. רשימות מסננות פרויקטים מחוקים. קבצים, חדרים וחישובים נשארים בבסיס.

## כניסה ופרטים

המסך הפעיל הוא shell, לא `ProjectDetailScreen`. הפרטים המוצגים: כותרת, כתובת, טאבים, חדרים, אלמנטים, BOQ. אין מפה ואין גיאוקוד לכתובת. הכתובת היא טקסט חופשי.

## תאריכים

`createdAt` ו־`updatedAt` על הפרויקט. הרשימה ממיינת לפי `createdAt`, `title`, או `updatedAt`. אין תאריך התחלה, סיום, או גרסת תוכנית.

## תיקיות וקבצים

אין תיקיות משתמש. קבצים שמורים תחת `uploads/plans` בשרת. סוג נקבע ב־`detectFileType`: pdf, image, dwg.

## חלוקה מרחבית

הקוד מכיר קומה כמספר (`rooms.floorNo`, `plans.floorsCount`). הפרומפט של Claude מבקש לאחד בניין מגורים לכמה יחידות על אותו גיליון, אבל אין טבלת בניין או דירה. חדר הוא הרמה הנמוכה ביותר.

## חישובים ושמירה

חישוב חדש מוחק את `calculations` ואת `boq_items` של הפרויקט וכותב מחדש. מחירי יחידה בשרת נשמרים בעדכון נפרד. ב־Mock, `materializeCalc` שומר `unitPrice` לפי `itemKey` אחרי חישוב מחדש.

## חיפוש

Flutter וה־Web מסננים כותרת וכתובת בצד הלקוח או בפרמטרים של הרשימה. השרת מחזיר את פרויקטי המשתמש. חיפוש טקסט מלא על תוכן התוכנית אינו קיים.

## קשרים

פרויקט הוא ההורה של קבצים, jobs, תוכניות, חישובים, ושורות BOQ. חדרים ואלמנטים תלויים בתוכנית, לא ישירות בפרויקט.
