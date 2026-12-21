// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Hebrew (`he`).
class AppLocalizationsHe extends AppLocalizations {
  AppLocalizationsHe([String locale = 'he']) : super(locale);

  @override
  String get appTitle => 'Kammut AI';

  @override
  String get login => 'התחברות';

  @override
  String get register => 'הרשמה';

  @override
  String get email => 'אימייל';

  @override
  String get password => 'סיסמה';

  @override
  String get name => 'שם';

  @override
  String get haveAccount => 'יש לי חשבון';

  @override
  String get createAccount => 'יצירת חשבון';

  @override
  String get loginSuccess => 'ברוך שובך!';

  @override
  String get registerSuccess => 'החשבון נוצר — ברוך הבא!';

  @override
  String get projects => 'פרויקטים';

  @override
  String get newProject => 'פרויקט חדש';

  @override
  String get noProjectsYet => 'אין פרויקטים עדיין';

  @override
  String get createFirstProject => 'צור פרויקט ראשון';

  @override
  String get project => 'פרויקט';

  @override
  String get tryAgain => 'נסה שוב';

  @override
  String get retryFile => 'נסה שוב';

  @override
  String get retryThisFile => 'נסה שוב קובץ זה';

  @override
  String get retryingFile => 'מריצים ניתוח מחדש…';

  @override
  String get analysisTimedOut =>
      'הניתוח נקטע בגלל זמן. ייתכן שהתור לא רץ — בדקו את ה-worker ונסו שוב.';

  @override
  String get analysisFailed => 'ניתוח התוכנית נכשל.';

  @override
  String get errVisionJsonParse =>
      'ה-AI החזיר נתונים לא שלמים. לחצו «נסה שוב» לניתוח הקובץ מחדש.';

  @override
  String get errVisionTruncated =>
      'התוכנית גדולה והניתוח נקטע. לחצו «נסה שוב» — בדרך כלל הניסיון השני מצליח.';

  @override
  String get errVisionEmpty => 'לא התקבלו נתוני תוכנית. לחצו «נסה שוב».';

  @override
  String get errVisionNoResponse => 'לא התקבלה תשובה מהמודל. נסו שוב בעוד רגע.';

  @override
  String get errVisionRequestTooLarge =>
      'הקובץ גדול מדי לניתוח. נסו PDF קטן יותר או פחות עמודים.';

  @override
  String get errVisionRateLimit =>
      'ה-AI עמוס כרגע. המתינו דקה ולחצו «נסה שוב».';

  @override
  String get errDwgConversion =>
      'לא ניתן להמיר את קובץ ה-DWG. ייצאו ל-PDF והעלו שוב.';

  @override
  String get errFileNotFound => 'הקובץ שהועלה חסר בשרת. אנא העלו שוב.';

  @override
  String get calcTimedOut => 'החישוב נקטע בגלל זמן. נסו שוב בעוד רגע.';

  @override
  String get calcFailed => 'החישוב נכשל.';

  @override
  String get queueDidNotStart =>
      'ההעלאה הצליחה אבל לא נוצרה משימת ניתוח. האם ה-worker רץ?';

  @override
  String get analysisComplete => 'ניתוח התוכנית הושלם.';

  @override
  String analysisCompleteWithFailures(int failed, int total) {
    return '$failed מתוך $total תוכניות נכשלו בניתוח.';
  }

  @override
  String get calcComplete => 'החישובים הושלמו.';

  @override
  String get backToLogin => 'חזרה להתחברות';

  @override
  String get uploadPlan => 'העלאת תוכנית';

  @override
  String get runCalculations => 'הרצת חישובים';

  @override
  String get export => 'ייצוא';

  @override
  String get boq => 'כתב כמויות';

  @override
  String jobStatus(String status, int progress) {
    return 'סטטוס: $status ($progress%)';
  }

  @override
  String get settings => 'הגדרות';

  @override
  String get logout => 'התנתקות';

  @override
  String get subscription => 'מנוי';

  @override
  String get subscriptionHint => 'Stripe — בדוק סטטוס ב-API';

  @override
  String get admin => 'ניהול';

  @override
  String get language => 'שפה';

  @override
  String get languageHebrew => 'עברית';

  @override
  String get languageEnglish => 'English';

  @override
  String get confirmBatch => 'אישור מהיר (צהוב)';

  @override
  String get validateElements => 'אימות אלמנטים';

  @override
  String get enterDimensions => 'הזנת מידות';

  @override
  String get widthM => 'רוחב (מ\')';

  @override
  String get heightM => 'גובה (מ\')';

  @override
  String get cancel => 'ביטול';

  @override
  String get save => 'שמור';

  @override
  String get colNo => 'מס\'';

  @override
  String get colDescription => 'תיאור';

  @override
  String get colUnit => 'יחידה';

  @override
  String get colQuantity => 'כמות';

  @override
  String get colPrice => 'מחיר';

  @override
  String get colTotal => 'סה\"כ';

  @override
  String get exportPdfRtl => 'ייצוא PDF (עברית RTL)';

  @override
  String get exportExcel => 'ייצוא Excel';

  @override
  String get sendWhatsapp => 'שליחה ל-WhatsApp';

  @override
  String shareLink(String link) {
    return 'קישור שיתוף: $link';
  }

  @override
  String get users => 'משתמשים';

  @override
  String get engineeringRules => 'כללי הנדסה';

  @override
  String get jobQueued => 'בתור';

  @override
  String get jobProcessing => 'מעבד';

  @override
  String get jobDone => 'הושלם';

  @override
  String get jobFailed => 'נכשל';

  @override
  String get loginTagline => 'ניתוח תוכניות וכתב כמויות';

  @override
  String get createFirstProjectHint => 'העלה תוכניות וצור כתב כמויות תוך דקות.';

  @override
  String get uploadPlans => 'העלאת תוכניות';

  @override
  String uploadPlansHint(int max) {
    return 'בחר עד $max קבצי PDF או תמונה בבת אחת';
  }

  @override
  String get tapToSelectFiles => 'הקש לבחירת קבצים';

  @override
  String get supportedFormats => 'PDF, PNG, JPG, DWG';

  @override
  String maxFilesWarning(int max) {
    return 'רק $max הקבצים הראשונים יועלו';
  }

  @override
  String get uploadProgress => 'התקדמות העלאה';

  @override
  String uploadProgressSummary(int done, int failed, int active, int total) {
    return '$done הושלמו · $failed נכשלו · $active בתהליך ($total סה\"כ)';
  }

  @override
  String get phasePicking => 'נבחר';

  @override
  String get phaseUploading => 'מעלה…';

  @override
  String get stepUpload => 'העלאה';

  @override
  String get stepVision => 'ראייה';

  @override
  String get stepValidate => 'אימות';

  @override
  String get stepCalculate => 'חישוב';

  @override
  String get actions => 'פעולות';

  @override
  String get plansSection => 'תוכניות';

  @override
  String plansCount(int count) {
    return '$count תוכניות עובדו';
  }

  @override
  String planLabel(String id) {
    return 'תוכנית $id';
  }

  @override
  String get exportHint =>
      'הקבצים יורדו למכשיר וייפתחו באפליקציית PDF או גיליון.';

  @override
  String exportSaved(String filename) {
    return 'נשמר $filename — פתח מהורדות או מנהל הקבצים.';
  }

  @override
  String get whatsAppShareText => 'Kammut AI — כתב כמויות';

  @override
  String get renameProject => 'שנה שם פרויקט';

  @override
  String get projectName => 'שם הפרויקט';

  @override
  String get projectRenamed => 'שם הפרויקט עודכן';

  @override
  String uploadingFiles(int current, int total) {
    return 'מעלה קובץ $current מתוך $total…';
  }

  @override
  String filesQueued(int count) {
    return '$count קבצים בתור לניתוח';
  }

  @override
  String analyzingPlans(int done, int total) {
    return 'מנתח $done/$total תוכניות…';
  }

  @override
  String uploadComplete(int count) {
    return 'כל $count הקבצים עובדו';
  }

  @override
  String uploadPartialFail(int done, int failed) {
    return '$done הושלמו, $failed נכשלו';
  }

  @override
  String get brandKammut => 'כמות';

  @override
  String get brandAi => 'AI';

  @override
  String get beta => 'Beta';

  @override
  String get projectsSubtitle => 'תיקיות הפרויקטים שלך';

  @override
  String get tabPlan => 'תוכנית';

  @override
  String get tabAi => 'ניתוח';

  @override
  String get tabBoq => 'BOQ';

  @override
  String get tabExport => 'ייצוא';

  @override
  String get tapRoomHint => '👆 לחץ על חדר לשינוי שם או פרטים';

  @override
  String get planCanvasHint => 'גרור לניווט · צבוט לזום';

  @override
  String planRoomCount(int count) {
    return '$count חדרים';
  }

  @override
  String get siStandard => 'תקן ישראלי SI';

  @override
  String get claudeVision => 'Claude Opus Vision';

  @override
  String get claudeVisionSub => 'קורא תוכניות ישראליות (עברית) עם Claude Opus';

  @override
  String get analyzePlans => 'נתח תוכניות';

  @override
  String get aiStepScan => 'סורק PDF…';

  @override
  String get aiStepScale => 'מזהה קנ\"מ 1:50…';

  @override
  String get aiStepWalls => 'מזהה קירות ופתחים…';

  @override
  String get aiStepRooms => 'מחלץ חדרים…';

  @override
  String get aiStepBeams => 'מזהה קורות CON 3A…';

  @override
  String get aiStepBoq => 'מחשב כמויות…';

  @override
  String filesBadge(int count) {
    return '$count קבצים';
  }

  @override
  String get filterAll => 'הכל';

  @override
  String get filterConcrete => 'בטון';

  @override
  String get filterBlocks => 'בלוקים';

  @override
  String get filterSteel => 'ברזל';

  @override
  String get filterTiles => 'ריצוף';

  @override
  String get colAccuracy => 'דיוק';

  @override
  String get boqEmpty => 'הרץ חישובים ליצירת כתב כמויות';

  @override
  String boqBasedOnRooms(int count) {
    return 'חושב לפי $count חדרים • נוסחאות הנדסה SI';
  }

  @override
  String boqAccuracyTitle(int score) {
    return 'רמת ביטחון בכתב כמויות: $score%';
  }

  @override
  String get boqAccuracyHigh =>
      'הזיהוי נראה טוב — עדיין מומלץ לאמת כמויות קריטיות לפני הזמנה.';

  @override
  String get boqAccuracyMedium =>
      'יש שורות שכדאי לבדוק — לחצו על האחוז כדי לראות למה.';

  @override
  String get boqAccuracyLow =>
      'ביטחון כללי נמוך — לחצו על שורה כדי לראות מה לא ודאי.';

  @override
  String boqContingencyNote(int percent) {
    return 'כולל כ־$percent% רזרבה + פחת חומרים כדי שהכמויות לא יחסרו בשטח.';
  }

  @override
  String get boqWhyLowAccuracy => 'למה הציון הזה?';

  @override
  String get boqTapLineForAccuracy => 'לחצו על שורה כדי לראות למה האחוז הזה';

  @override
  String boqItemAccuracyTitle(int score) {
    return 'ביטחון $score%';
  }

  @override
  String get boqItemAccuracyWhy => 'למה המספר הזה?';

  @override
  String get boqItemAccuracyClose => 'הבנתי';

  @override
  String get boqRoomBreakdown => 'פירוט לפי חדר';

  @override
  String get totalSummary => 'סה\"כ';

  @override
  String get exportPdfShort => 'ייצא PDF';

  @override
  String get roomName => 'חדר';

  @override
  String get roomRenameHint => 'פרטי החדר יופיעו בכתב הכמויות לאחר חישוב.';

  @override
  String get deleteProject => 'מחק פרויקט';

  @override
  String deleteProjectConfirm(String title) {
    return 'למחוק את \"$title\"? הפרויקט יוסר מהרשימה שלך אך יישמר בשרת.';
  }

  @override
  String get projectDeleted => 'הפרויקט נמחק';

  @override
  String get ok => 'אישור';
}
