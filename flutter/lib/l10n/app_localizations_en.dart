// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Kammut AI';

  @override
  String get login => 'Login';

  @override
  String get register => 'Register';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get name => 'Name';

  @override
  String get haveAccount => 'I already have an account';

  @override
  String get createAccount => 'Create an account';

  @override
  String get loginSuccess => 'Welcome back!';

  @override
  String get registerSuccess => 'Account created — welcome!';

  @override
  String get projects => 'Projects';

  @override
  String get newProject => 'New Project';

  @override
  String get noProjectsYet => 'No projects yet';

  @override
  String get createFirstProject => 'Create first project';

  @override
  String get project => 'Project';

  @override
  String get tryAgain => 'Try again';

  @override
  String get retryFile => 'Retry';

  @override
  String get retryThisFile => 'Retry this file';

  @override
  String get retryingFile => 'Retrying analysis…';

  @override
  String get analysisTimedOut =>
      'Analysis timed out. The queue may not be running — check the backend worker and try again.';

  @override
  String get analysisFailed => 'Plan analysis failed.';

  @override
  String get errVisionJsonParse =>
      'The AI returned incomplete plan data. Tap Retry to analyze this file again.';

  @override
  String get errVisionTruncated =>
      'The plan is large and analysis was cut off. Tap Retry — a second pass usually completes.';

  @override
  String get errVisionEmpty =>
      'No plan data was returned. Tap Retry to try again.';

  @override
  String get errVisionNoResponse =>
      'No response from the vision model. Tap Retry in a moment.';

  @override
  String get errVisionRequestTooLarge =>
      'This file is too large for analysis. Try a smaller PDF or fewer pages.';

  @override
  String get errVisionRateLimit =>
      'The AI is busy right now. Wait a minute, then tap Retry.';

  @override
  String get errDwgConversion =>
      'Could not convert this DWG file. Export to PDF and upload again.';

  @override
  String get errFileNotFound =>
      'Uploaded file is missing on the server. Please upload again.';

  @override
  String get calcTimedOut => 'Calculation timed out. Try again in a moment.';

  @override
  String get calcFailed => 'Calculation failed.';

  @override
  String get queueDidNotStart =>
      'Upload succeeded but no analysis job was created. Is the worker running?';

  @override
  String get analysisComplete => 'Plan analysis finished.';

  @override
  String analysisCompleteWithFailures(int failed, int total) {
    return '$failed of $total plans failed analysis.';
  }

  @override
  String get calcComplete => 'Calculations finished.';

  @override
  String get backToLogin => 'Back to login';

  @override
  String get uploadPlan => 'Upload plan';

  @override
  String get runCalculations => 'Run calculations';

  @override
  String get export => 'Export';

  @override
  String get boq => 'Bill of Quantities';

  @override
  String jobStatus(String status, int progress) {
    return 'Status: $status ($progress%)';
  }

  @override
  String get settings => 'Settings';

  @override
  String get logout => 'Log out';

  @override
  String get subscription => 'Subscription';

  @override
  String get subscriptionHint => 'Stripe — check status via API';

  @override
  String get admin => 'Admin';

  @override
  String get language => 'Language';

  @override
  String get languageHebrew => 'Hebrew';

  @override
  String get languageEnglish => 'English';

  @override
  String get confirmBatch => 'Quick confirm (yellow)';

  @override
  String get validateElements => 'Validate elements';

  @override
  String get enterDimensions => 'Enter dimensions';

  @override
  String get widthM => 'Width (m)';

  @override
  String get heightM => 'Height (m)';

  @override
  String get cancel => 'Cancel';

  @override
  String get save => 'Save';

  @override
  String get colNo => 'No.';

  @override
  String get colDescription => 'Description';

  @override
  String get colUnit => 'Unit';

  @override
  String get colQuantity => 'Qty';

  @override
  String get colPrice => 'Price';

  @override
  String get colTotal => 'Total';

  @override
  String get exportPdfRtl => 'Export PDF (Hebrew RTL)';

  @override
  String get exportExcel => 'Export Excel';

  @override
  String get sendWhatsapp => 'Send via WhatsApp';

  @override
  String shareLink(String link) {
    return 'Share link: $link';
  }

  @override
  String get users => 'Users';

  @override
  String get engineeringRules => 'Engineering rules';

  @override
  String get jobQueued => 'queued';

  @override
  String get jobProcessing => 'processing';

  @override
  String get jobDone => 'done';

  @override
  String get jobFailed => 'failed';

  @override
  String get loginTagline => 'Architectural plan analysis & BOQ';

  @override
  String get createFirstProjectHint =>
      'Upload plans and generate a bill of quantities in minutes.';

  @override
  String get uploadPlans => 'Upload plans';

  @override
  String uploadPlansHint(int max) {
    return 'Select up to $max PDF or image files at once';
  }

  @override
  String get tapToSelectFiles => 'Tap to select files';

  @override
  String get supportedFormats => 'PDF, PNG, JPG, DWG';

  @override
  String maxFilesWarning(int max) {
    return 'Only the first $max files will be uploaded';
  }

  @override
  String get uploadProgress => 'Upload progress';

  @override
  String uploadProgressSummary(int done, int failed, int active, int total) {
    return '$done done · $failed failed · $active in progress ($total total)';
  }

  @override
  String get phasePicking => 'Selected';

  @override
  String get phaseUploading => 'Uploading…';

  @override
  String get stepUpload => 'Upload';

  @override
  String get stepVision => 'Vision';

  @override
  String get stepValidate => 'Validate';

  @override
  String get stepCalculate => 'Calculate';

  @override
  String get actions => 'Actions';

  @override
  String get plansSection => 'Plans';

  @override
  String plansCount(int count) {
    return '$count plan(s) processed';
  }

  @override
  String planLabel(String id) {
    return 'Plan $id';
  }

  @override
  String get exportHint =>
      'Files download to your device and open in your PDF or spreadsheet app.';

  @override
  String exportSaved(String filename) {
    return 'Saved $filename — open from your Downloads or file manager.';
  }

  @override
  String get whatsAppShareText => 'Kammut AI — Bill of Quantities';

  @override
  String get renameProject => 'Rename project';

  @override
  String get projectName => 'Project name';

  @override
  String get projectRenamed => 'Project renamed';

  @override
  String uploadingFiles(int current, int total) {
    return 'Uploading file $current of $total…';
  }

  @override
  String filesQueued(int count) {
    return '$count files queued for analysis';
  }

  @override
  String analyzingPlans(int done, int total) {
    return 'Analyzing $done/$total plans…';
  }

  @override
  String uploadComplete(int count) {
    return 'All $count files processed';
  }

  @override
  String uploadPartialFail(int done, int failed) {
    return '$done done, $failed failed';
  }

  @override
  String get brandKammut => 'Kammut';

  @override
  String get brandAi => 'AI';

  @override
  String get beta => 'Beta';

  @override
  String get projectsSubtitle => 'Your plan folders';

  @override
  String get tabPlan => 'Plan';

  @override
  String get tabAi => 'AI';

  @override
  String get tabBoq => 'BOQ';

  @override
  String get tabExport => 'Export';

  @override
  String get tapRoomHint => '👆 Tap a room to rename or view details';

  @override
  String get planCanvasHint => 'Drag to pan · pinch to zoom';

  @override
  String planRoomCount(int count) {
    return '$count rooms';
  }

  @override
  String get siStandard => 'SI Standard';

  @override
  String get claudeVision => 'Claude Opus Vision';

  @override
  String get claudeVisionSub =>
      'Reads Israeli plans (Hebrew labels) with Claude Opus';

  @override
  String get analyzePlans => 'Analyze plans';

  @override
  String get aiStepScan => 'Scanning PDF…';

  @override
  String get aiStepScale => 'Detecting scale 1:50…';

  @override
  String get aiStepWalls => 'Identifying walls & openings…';

  @override
  String get aiStepRooms => 'Extracting rooms…';

  @override
  String get aiStepBeams => 'Detecting beams CON 3A…';

  @override
  String get aiStepBoq => 'Building BOQ…';

  @override
  String filesBadge(int count) {
    return '$count files';
  }

  @override
  String get filterAll => 'All';

  @override
  String get filterConcrete => 'Concrete';

  @override
  String get filterBlocks => 'Blocks';

  @override
  String get filterSteel => 'Steel';

  @override
  String get filterTiles => 'Tiles';

  @override
  String get colAccuracy => 'Acc.';

  @override
  String get boqEmpty => 'Run calculations to generate BOQ';

  @override
  String boqBasedOnRooms(int count) {
    return 'Calculated from $count rooms using SI engineering formulas';
  }

  @override
  String boqAccuracyTitle(int score) {
    return 'BOQ confidence: $score%';
  }

  @override
  String get boqAccuracyHigh =>
      'Detection looks solid — still verify critical counts before ordering.';

  @override
  String get boqAccuracyMedium =>
      'Some lines need a closer look — tap a % to see why.';

  @override
  String get boqAccuracyLow =>
      'Low overall confidence — tap any line to see what\'s uncertain.';

  @override
  String boqContingencyNote(int percent) {
    return 'Includes ~$percent% contingency + material waste so takeoff is less likely to run short.';
  }

  @override
  String get boqWhyLowAccuracy => 'Why this score?';

  @override
  String get boqTapLineForAccuracy =>
      'Tap any line to see why that confidence %';

  @override
  String boqItemAccuracyTitle(int score) {
    return '$score% confidence';
  }

  @override
  String get boqItemAccuracyWhy => 'Why this number?';

  @override
  String get boqItemAccuracyClose => 'Got it';

  @override
  String get boqRoomBreakdown => 'Breakdown by room';

  @override
  String get totalSummary => 'Total';

  @override
  String get exportPdfShort => 'Export PDF';

  @override
  String get roomName => 'Room';

  @override
  String get roomRenameHint =>
      'Room details will appear in BOQ after calculation.';

  @override
  String get deleteProject => 'Delete project';

  @override
  String deleteProjectConfirm(String title) {
    return 'Delete \"$title\"? The project will be hidden from your list but kept on the server.';
  }

  @override
  String get projectDeleted => 'Project deleted';

  @override
  String get ok => 'OK';
}
