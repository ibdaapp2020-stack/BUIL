# 2D and 3D Audit

## 2D

קיים קנבס דו־ממדי ביתי.

- Flutter: `app/lib/widgets/floor_plan_canvas.dart`, ציור Flutter `CustomPainter`.
- Web: `frontend/src/components/shared/floor-plan-canvas.tsx` על SVG או שכבת div. הגיאומטריה ב־`frontend/src/utils/floor-plan.ts`.
- אין Fabric, Paper.js, OpenLayers, Leaflet, או PDF.js בתלויות ה־frontend.
- בשרת, `sharp` משמש לדחיסת תמונה לפני Claude. `pdftoppm` מרסטר PDF. התוצאה לא מוצגת למשתמש כשרטוט.

הקנבס מציג מלבן לכל חדר לפי bbox מנורמל, צבע לפי סוג החדר, zoom, pan, ו־fit. לחיצה בוחרת חדר. אין שרטוט קירות כפולי־קו, אין snap, ואין מדידה.

## 3D

אינו קיים.

נבדק חיפוש על `three`, `webgl`, `react-three` בקבצי המקור. אין התאמות. אין גובה מבנה כמודל, אין המרת תוכנית למודל, ואין מצלמות. הגובה `2.75` מ׳ הוא קבוע חישובי ב־`roomMetrics.ts`, לא ציר במודל.

סטטוס 2D: IMPLEMENTED כתצוגת חדרים, PARTIAL כהצגת תוכנית. סטטוס 3D: MISSING.
