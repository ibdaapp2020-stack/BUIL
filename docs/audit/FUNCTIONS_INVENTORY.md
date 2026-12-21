# Functions Inventory

הטבלה מכסה פונקציות עסקיות מיוצאות ואת פעולות הממשק. עוזרי שורה פרטיים (`round2`, `param`, `line`) לא נספרו בנפרד. הם נקראים רק מתוך הפונקציות שכאן.

עמודת Data: האם הפונקציה בשרת דורשת Postgres. עמודת Test: מה רץ ב־audit הזה.

| ID | פונקציה | מודול | קובץ | שורות | קלט → פלט | מי מפעיל | Flutter | Web | Data | Test | סטטוס |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F01 | register / login / me / logout | auth | `authController.ts` | handlers | אימייל וסיסמה → JWT | מסך כניסה | כן | כן | כן בשרת | Mock unit | MOCK ONLY ב־Web, IMPLEMENTED בשרת |
| F02 | authMiddleware | auth | `middlewares/auth.ts` | 13–37 | Bearer → req.user או 401 | כל route פרטי | דרך ApiClient | ApiRepository | כן, revoked_tokens | לא | IMPLEMENTED |
| F03 | adminMiddleware | auth | `middlewares/auth.ts` | 39–45 | role admin או 403 | admin routes | חלקית, מסך קריאה | כן | לא | Mock 403 ב־unit | MOCK ONLY |
| F04 | projectAccessMiddleware | authz | `projectAccess.ts` | 10–34 | project id של הבעלים | routes של פרויקט | כן | כן | כן | לא | IMPLEMENTED |
| F05 | create/list/get/update/delete project | projects | `projectController.ts` | handlers | כותרת, כתובת | רשימה ו־shell | כן | כן | כן | Mock CRUD unit | MOCK ONLY |
| F06 | softDeleteOwnedProject | projects | `projectAccessService.ts` | export | id → deletedAt | DELETE | כן | כן | כן | Mock unit | MOCK ONLY |
| F07 | upload single / batch | files | `routes/index.ts` | 53–80 | קובץ → file + vision job | טאב תוכנית | כן | כן | כן | Mock unit, כולל fail | MOCK ONLY |
| F08 | sanitizeFilename, detectFileType | files | `helpers.ts` | 6–47 | שם ו־mime → סוג | upload | לא ישירות | `config/env.ts` | לא | לא | IMPLEMENTED |
| F09 | convertDwgToPdf | files | `dwgConverter.ts` | 21–47 | נתיב DWG → PDF | worker / internal | אין UI נפרד | מדומה | דיסק + תהליך חיצוני | לא | PARTIAL |
| F10 | processVisionJob | AI | `visionWorker.ts` | 31 | job → rooms, elements | BullMQ | דרך polling | דרך polling ב־API | כן | לא | IMPLEMENTED, לא הורץ |
| F11 | analyzePlan | AI | `visionService.ts` | 323 | קובץ → PlanAnalysisResult | worker | כן בשרת | לא מהדפדפן | קבצים | לא | IMPLEMENTED |
| F12 | prepareVisionContent | AI | `visionPayloadPrep.ts` | 120 | PDF/תמונה → blocks | analyzePlan | שרת | לא | דיסק | unit קיים, לא הורץ | IMPLEMENTED |
| F13 | parseVisionJsonObject | AI | `visionJson.ts` | 174 | טקסט → אובייקט | analyzePlan | שרת | לא | לא | unit קיים, לא הורץ | IMPLEMENTED |
| F14 | materializeVision | AI mock | `mock-repository.ts` | 208–231 | job → חדרים קבועים | Web upload | לא | כן | localStorage | unit | MOCK ONLY |
| F15 | applyPlanMetadataToProject | naming | `projectNamingService.ts` | 183 | חדרים → כותרת | worker | שרת | לא | כן | unit קיים, לא הורץ | IMPLEMENTED |
| F16 | confirmElement, batchConfirm | validation | `validationService.ts` | 29–72 | id, מידות → status, corrections | Plan viewer | רק מסך מת | כן בטאב | כן | Mock unit | Web MOCK ONLY, Flutter DISCONNECTED |
| F17 | confidenceToStatus | validation | `helpers.ts` | 48 | ציון → auto/confirm/manual | שמירת אלמנט | כן | מקביל ב־UI | לא | לא | IMPLEMENTED |
| F18 | estimateWallAreaM2 | measure | `roomMetrics.ts` | 44–63 | שטח ודגלים → מ״ר קיר | buildRoomInput | שרת | חסר | לא | unit קיים, לא הורץ | IMPLEMENTED בשרת, MISSING ב־Web |
| F19 | inferRoomFlags | measure | `roomMetrics.ts` | 24–41 | שם → דגלי חדר | buildRoomInput | שרת | חלקית בשמות seed | לא | unit קיים, לא הורץ | IMPLEMENTED |
| F20 | buildRoomInput | measure | `roomInputBuilder.ts` | 118–147 | חדר + אלמנטים → RoomInput | runProjectCalculations | שרת | לא | לא | לא בנפרד | IMPLEMENTED |
| F21 | dedupeDoors, reconcileDoorCount | measure | `doorCounting.ts` | 52–192 | דלתות וחדרים → ספירה | calculationService | שרת | חסר | לא | unit קיים, לא הורץ | IMPLEMENTED בשרת, MISSING ב־Web |
| F22 | calculateRoomQuantities | calc | `calculationFormulas.ts` 114–204, `formulas.ts` 105–184 | חדר + SI → שורות | calc worker / buildTakeoff | שרת | כן | לא | Web vitest עבר. Jest לא הורץ | VERIFIED WORKING ב־Web, IMPLEMENTED בשרת |
| F23 | runProjectCalculations | calc | `calculationService.ts` | 88–248 | projectId → itemCount | calc worker | שרת | ApiRepository ממתין ל־job | כן | לא | IMPLEMENTED |
| F24 | buildTakeoff | calc | `aggregate.ts` | 20–53 | חדרים → סכומים | Mock calc ו־seed | לא | כן | לא | עקיף דרך נוסחאות | MOCK ONLY |
| F25 | materializeCalc | calc | `mock-repository.ts` | 233–256 | חדרים → boq, שומר מחיר | כפתור חישוב | לא | כן | localStorage | unit | VERIFIED WORKING על Mock |
| F26 | buildItemAccuracy | boq | `itemAccuracy.ts`, `accuracy.ts` | שרת 53, Web 42 | itemKey + הקשר → נימוקים | דיאלוג דיוק | כן | כן | חלקי | לא על כל המפתחות | PARTIAL, נפתח ידנית בסשן קודם |
| F27 | getBoq / prices | boq | `boqData.ts`, controller | — | פרויקט → שורות | טאב BOQ | כן | כן | כן | Mock unit למחיר | MOCK ONLY |
| F28 | generatePdf, generateExcel | export | `reportingService.ts` | 51, 208 | פרויקט → קובץ | export routes | כן | רק במצב API | כן | לא | IMPLEMENTED |
| F29 | buildPdf, buildExcel | export | `files.ts` | 134, 47 | שורות → bytes | Mock export | לא | כן | לא | unit בודק חתימת %PDF ו־PK | VERIFIED WORKING |
| F30 | sendWhatsapp | export | controller | route 108 | job MVP | Flutter לא קורא. Web לא קורא ל־endpoint | לא במסך | שיתוף מקומי | כן אם ייקרא | לא | DISCONNECTED מהממשק |
| F31 | createCheckoutSession | billing | `stripeService.ts` | 19 | tier → session | אין כפתור | לא | לא | Stripe | לא | DISCONNECTED |
| F32 | listUsers, updateUser, engineering rules | admin | `adminController.ts` | — | role או JSON | מסך admin | קריאה | כתיבה ב־Mock | כן | Mock unit | Web MOCK ONLY, Flutter UI ONLY לכתיבה |
| F33 | FloorPlanCanvas / layoutRooms | 2d | `floor-plan.ts` 97, canvas components | חדרים → מלבנים | טאב תוכנית | כן | כן | לא | לא כ־unit | IMPLEMENTED |
| F34 | useProjectWorkspace | ui | `use-project-workspace.ts` | 29 | projectId → מצב מסך | shell | לא | כן | repository | לא | IMPLEMENTED |
| F35 | getRepository | data | `services/index.ts` | 8–15 | env → Mock או API | כל מסך | לא | כן | לפי מצב | לא | VERIFIED WORKING כברירת Mock |

בעיות חוזרות: F18 ו־F21 חסרים ב־Web ולכן כתב כמויות אחרי העלאה חדשה ב־Mock תלוי בחדרים הסינתטיים, לא באומדן הקיר של השרת. F16 מנותק מהניווט הפעיל של Flutter. F09 ו־F11 לא נבדקו מול קובץ אמיתי.
