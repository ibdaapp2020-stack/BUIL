# Plans and Measurements

הבדיקה עקבה אחרי הקוד שמאחורי כל פעולה, לא אחרי תווית על כפתור.

| יכולת | סטטוס | ראיה |
| --- | --- | --- |
| העלאת PDF | IMPLEMENTED בשרת, MOCK ONLY ב־Web | `upload.single('file')`, `ALLOWED_MIMES`, Web `ALLOWED_EXTENSIONS` |
| העלאת PNG/JPG/JPEG | IMPLEMENTED / MOCK ONLY | אותו מסלול |
| העלאת DWG | PARTIAL | השרת שומר את הקובץ ומפעיל `convertDwgToPdf` רק אם מותקן `ODAFileConverter` או `DWG_CONVERTER_CMD`. ב־Mock מסומן `dwgConversion: simulated` ואין המרה |
| DXF | MISSING | אין אזכור בקוד |
| קריאת תוכנית | IMPLEMENTED בשרת, MOCK ONLY ב־Web | `analyzePlan` שולח ל־Claude. בלי מפתח, `visionTestMode` מחזיר ניתוח קבוע |
| הצגת קובץ השרטוט עצמו | MISSING בממשק הפעיל | הקנבס מצייר מלבני חדרים מ־bbox, לא את ה־PDF או התמונה |
| מעבר בין עמודים | MISSING בממשק | `pdftoppm` קורא עד 12 עמודים ל־vision. אין בורר עמודים |
| Zoom ו־Pan | IMPLEMENTED על הקנבס | `floor_plan_canvas.dart` ו־`frontend/src/components/shared/floor-plan-canvas.tsx` |
| זיהוי קנה מידה | PARTIAL | הפרומפט מבקש מ־Claude להעריך לפי 1:50 או 1:100. `plans.scale` נשמר. אין כיול ידני |
| כיול מדידות | MISSING | אין כלי שממפה פיקסלים למטרים |
| מדידת אורך ביד | MISSING | אין כלי שרטוט של המשתמש |
| מדידת שטח ביד | MISSING | השטח מגיע מ־`area_m2` של החדר |
| מדידת היקף ביד | MISSING | ההיקף נאמד ב־`estimateWallAreaM2` |
| נפח | IMPLEMENTED כנוסחה | ראה `QUANTITY_CALCULATIONS.md`. אין כלי מדידת נפח על השרטוט |
| סימון נקודות, קווים, אזורים ביד | MISSING | bbox מגיע מה־AI או מנתוני seed |
| זיהוי קירות | PARTIAL | סוג אלמנט `wall` קיים. שטח הקיר ל־BOQ נאמד משטח הרצפה אם אין `wall_area_m2` |
| דלתות, חלונות, עמודים, קורות | IMPLEMENTED בשרת | פרומפט + `applyElementsToRoomInput` |
| זיהוי חדרים | IMPLEMENTED בשרת, סינתטי ב־Mock | `collectRoomsFromAnalysis` |
| שכבות שרטוט CAD | MISSING | אין קריאת layers |
| שמירת מדידות | IMPLEMENTED | `rooms.dimensions`, `elements.dimensions`, `corrections` |
| עריכת מדידות | PARTIAL | אישור אלמנט ועריכת רוחב וגובה כשהציון נמוך. אין עריכת שטח חדר במסך |
| ייצוא תוכנית מסומנת | MISSING | הייצוא הוא טבלת BOQ, לא PDF של השרטוט |

## מה הקנבס עושה

`layoutRooms` ב־`frontend/src/utils/floor-plan.ts` מנרמל bbox לטווח 0–1000 ומפריד חפיפות. לחיצה על חדר פותחת שינוי שם. זהו תצוגת נתונים, לא מנוע CAD.

## Plan Viewer

ב־Flutter, `PlanViewerWidget` מופיע רק בתוך `ProjectDetailScreen`, והמסך הזה אינו רשום ב־`app.dart`. המסלול הפעיל, ה־shell, לא מייבא אותו.  
ב־Web, `PlanViewer` כן נמצא בתוך טאב התוכנית ומאפשר אישור, אישור צהוב מהיר, ורשימת אלמנטים. זה חיבור של קוד שהיה מנותק מהניווט המקורי, לא כפתור דמה.
