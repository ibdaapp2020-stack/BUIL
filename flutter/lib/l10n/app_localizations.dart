import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_he.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations? of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations);
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('he'),
  ];

  /// Application title
  ///
  /// In en, this message translates to:
  /// **'Kammut AI'**
  String get appTitle;

  /// No description provided for @login.
  ///
  /// In en, this message translates to:
  /// **'Login'**
  String get login;

  /// No description provided for @register.
  ///
  /// In en, this message translates to:
  /// **'Register'**
  String get register;

  /// No description provided for @email.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get email;

  /// No description provided for @password.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get password;

  /// No description provided for @name.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get name;

  /// No description provided for @haveAccount.
  ///
  /// In en, this message translates to:
  /// **'I already have an account'**
  String get haveAccount;

  /// No description provided for @createAccount.
  ///
  /// In en, this message translates to:
  /// **'Create an account'**
  String get createAccount;

  /// No description provided for @loginSuccess.
  ///
  /// In en, this message translates to:
  /// **'Welcome back!'**
  String get loginSuccess;

  /// No description provided for @registerSuccess.
  ///
  /// In en, this message translates to:
  /// **'Account created — welcome!'**
  String get registerSuccess;

  /// No description provided for @projects.
  ///
  /// In en, this message translates to:
  /// **'Projects'**
  String get projects;

  /// No description provided for @newProject.
  ///
  /// In en, this message translates to:
  /// **'New Project'**
  String get newProject;

  /// No description provided for @noProjectsYet.
  ///
  /// In en, this message translates to:
  /// **'No projects yet'**
  String get noProjectsYet;

  /// No description provided for @createFirstProject.
  ///
  /// In en, this message translates to:
  /// **'Create first project'**
  String get createFirstProject;

  /// No description provided for @project.
  ///
  /// In en, this message translates to:
  /// **'Project'**
  String get project;

  /// No description provided for @tryAgain.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get tryAgain;

  /// No description provided for @retryFile.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get retryFile;

  /// No description provided for @retryThisFile.
  ///
  /// In en, this message translates to:
  /// **'Retry this file'**
  String get retryThisFile;

  /// No description provided for @retryingFile.
  ///
  /// In en, this message translates to:
  /// **'Retrying analysis…'**
  String get retryingFile;

  /// No description provided for @analysisTimedOut.
  ///
  /// In en, this message translates to:
  /// **'Analysis timed out. The queue may not be running — check the backend worker and try again.'**
  String get analysisTimedOut;

  /// No description provided for @analysisFailed.
  ///
  /// In en, this message translates to:
  /// **'Plan analysis failed.'**
  String get analysisFailed;

  /// No description provided for @errVisionJsonParse.
  ///
  /// In en, this message translates to:
  /// **'The AI returned incomplete plan data. Tap Retry to analyze this file again.'**
  String get errVisionJsonParse;

  /// No description provided for @errVisionTruncated.
  ///
  /// In en, this message translates to:
  /// **'The plan is large and analysis was cut off. Tap Retry — a second pass usually completes.'**
  String get errVisionTruncated;

  /// No description provided for @errVisionEmpty.
  ///
  /// In en, this message translates to:
  /// **'No plan data was returned. Tap Retry to try again.'**
  String get errVisionEmpty;

  /// No description provided for @errVisionNoResponse.
  ///
  /// In en, this message translates to:
  /// **'No response from the vision model. Tap Retry in a moment.'**
  String get errVisionNoResponse;

  /// No description provided for @errVisionRequestTooLarge.
  ///
  /// In en, this message translates to:
  /// **'This file is too large for analysis. Try a smaller PDF or fewer pages.'**
  String get errVisionRequestTooLarge;

  /// No description provided for @errVisionRateLimit.
  ///
  /// In en, this message translates to:
  /// **'The AI is busy right now. Wait a minute, then tap Retry.'**
  String get errVisionRateLimit;

  /// No description provided for @errDwgConversion.
  ///
  /// In en, this message translates to:
  /// **'Could not convert this DWG file. Export to PDF and upload again.'**
  String get errDwgConversion;

  /// No description provided for @errFileNotFound.
  ///
  /// In en, this message translates to:
  /// **'Uploaded file is missing on the server. Please upload again.'**
  String get errFileNotFound;

  /// No description provided for @calcTimedOut.
  ///
  /// In en, this message translates to:
  /// **'Calculation timed out. Try again in a moment.'**
  String get calcTimedOut;

  /// No description provided for @calcFailed.
  ///
  /// In en, this message translates to:
  /// **'Calculation failed.'**
  String get calcFailed;

  /// No description provided for @queueDidNotStart.
  ///
  /// In en, this message translates to:
  /// **'Upload succeeded but no analysis job was created. Is the worker running?'**
  String get queueDidNotStart;

  /// No description provided for @analysisComplete.
  ///
  /// In en, this message translates to:
  /// **'Plan analysis finished.'**
  String get analysisComplete;

  /// No description provided for @analysisCompleteWithFailures.
  ///
  /// In en, this message translates to:
  /// **'{failed} of {total} plans failed analysis.'**
  String analysisCompleteWithFailures(int failed, int total);

  /// No description provided for @calcComplete.
  ///
  /// In en, this message translates to:
  /// **'Calculations finished.'**
  String get calcComplete;

  /// No description provided for @backToLogin.
  ///
  /// In en, this message translates to:
  /// **'Back to login'**
  String get backToLogin;

  /// No description provided for @uploadPlan.
  ///
  /// In en, this message translates to:
  /// **'Upload plan'**
  String get uploadPlan;

  /// No description provided for @runCalculations.
  ///
  /// In en, this message translates to:
  /// **'Run calculations'**
  String get runCalculations;

  /// No description provided for @export.
  ///
  /// In en, this message translates to:
  /// **'Export'**
  String get export;

  /// No description provided for @boq.
  ///
  /// In en, this message translates to:
  /// **'Bill of Quantities'**
  String get boq;

  /// No description provided for @jobStatus.
  ///
  /// In en, this message translates to:
  /// **'Status: {status} ({progress}%)'**
  String jobStatus(String status, int progress);

  /// No description provided for @settings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settings;

  /// No description provided for @logout.
  ///
  /// In en, this message translates to:
  /// **'Log out'**
  String get logout;

  /// No description provided for @subscription.
  ///
  /// In en, this message translates to:
  /// **'Subscription'**
  String get subscription;

  /// No description provided for @subscriptionHint.
  ///
  /// In en, this message translates to:
  /// **'Stripe — check status via API'**
  String get subscriptionHint;

  /// No description provided for @admin.
  ///
  /// In en, this message translates to:
  /// **'Admin'**
  String get admin;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @languageHebrew.
  ///
  /// In en, this message translates to:
  /// **'Hebrew'**
  String get languageHebrew;

  /// No description provided for @languageEnglish.
  ///
  /// In en, this message translates to:
  /// **'English'**
  String get languageEnglish;

  /// No description provided for @confirmBatch.
  ///
  /// In en, this message translates to:
  /// **'Quick confirm (yellow)'**
  String get confirmBatch;

  /// No description provided for @validateElements.
  ///
  /// In en, this message translates to:
  /// **'Validate elements'**
  String get validateElements;

  /// No description provided for @enterDimensions.
  ///
  /// In en, this message translates to:
  /// **'Enter dimensions'**
  String get enterDimensions;

  /// No description provided for @widthM.
  ///
  /// In en, this message translates to:
  /// **'Width (m)'**
  String get widthM;

  /// No description provided for @heightM.
  ///
  /// In en, this message translates to:
  /// **'Height (m)'**
  String get heightM;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @colNo.
  ///
  /// In en, this message translates to:
  /// **'No.'**
  String get colNo;

  /// No description provided for @colDescription.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get colDescription;

  /// No description provided for @colUnit.
  ///
  /// In en, this message translates to:
  /// **'Unit'**
  String get colUnit;

  /// No description provided for @colQuantity.
  ///
  /// In en, this message translates to:
  /// **'Qty'**
  String get colQuantity;

  /// No description provided for @colPrice.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get colPrice;

  /// No description provided for @colTotal.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get colTotal;

  /// No description provided for @exportPdfRtl.
  ///
  /// In en, this message translates to:
  /// **'Export PDF (Hebrew RTL)'**
  String get exportPdfRtl;

  /// No description provided for @exportExcel.
  ///
  /// In en, this message translates to:
  /// **'Export Excel'**
  String get exportExcel;

  /// No description provided for @sendWhatsapp.
  ///
  /// In en, this message translates to:
  /// **'Send via WhatsApp'**
  String get sendWhatsapp;

  /// No description provided for @shareLink.
  ///
  /// In en, this message translates to:
  /// **'Share link: {link}'**
  String shareLink(String link);

  /// No description provided for @users.
  ///
  /// In en, this message translates to:
  /// **'Users'**
  String get users;

  /// No description provided for @engineeringRules.
  ///
  /// In en, this message translates to:
  /// **'Engineering rules'**
  String get engineeringRules;

  /// No description provided for @jobQueued.
  ///
  /// In en, this message translates to:
  /// **'queued'**
  String get jobQueued;

  /// No description provided for @jobProcessing.
  ///
  /// In en, this message translates to:
  /// **'processing'**
  String get jobProcessing;

  /// No description provided for @jobDone.
  ///
  /// In en, this message translates to:
  /// **'done'**
  String get jobDone;

  /// No description provided for @jobFailed.
  ///
  /// In en, this message translates to:
  /// **'failed'**
  String get jobFailed;

  /// No description provided for @loginTagline.
  ///
  /// In en, this message translates to:
  /// **'Architectural plan analysis & BOQ'**
  String get loginTagline;

  /// No description provided for @createFirstProjectHint.
  ///
  /// In en, this message translates to:
  /// **'Upload plans and generate a bill of quantities in minutes.'**
  String get createFirstProjectHint;

  /// No description provided for @uploadPlans.
  ///
  /// In en, this message translates to:
  /// **'Upload plans'**
  String get uploadPlans;

  /// No description provided for @uploadPlansHint.
  ///
  /// In en, this message translates to:
  /// **'Select up to {max} PDF or image files at once'**
  String uploadPlansHint(int max);

  /// No description provided for @tapToSelectFiles.
  ///
  /// In en, this message translates to:
  /// **'Tap to select files'**
  String get tapToSelectFiles;

  /// No description provided for @supportedFormats.
  ///
  /// In en, this message translates to:
  /// **'PDF, PNG, JPG, DWG'**
  String get supportedFormats;

  /// No description provided for @maxFilesWarning.
  ///
  /// In en, this message translates to:
  /// **'Only the first {max} files will be uploaded'**
  String maxFilesWarning(int max);

  /// No description provided for @uploadProgress.
  ///
  /// In en, this message translates to:
  /// **'Upload progress'**
  String get uploadProgress;

  /// No description provided for @uploadProgressSummary.
  ///
  /// In en, this message translates to:
  /// **'{done} done · {failed} failed · {active} in progress ({total} total)'**
  String uploadProgressSummary(int done, int failed, int active, int total);

  /// No description provided for @phasePicking.
  ///
  /// In en, this message translates to:
  /// **'Selected'**
  String get phasePicking;

  /// No description provided for @phaseUploading.
  ///
  /// In en, this message translates to:
  /// **'Uploading…'**
  String get phaseUploading;

  /// No description provided for @stepUpload.
  ///
  /// In en, this message translates to:
  /// **'Upload'**
  String get stepUpload;

  /// No description provided for @stepVision.
  ///
  /// In en, this message translates to:
  /// **'Vision'**
  String get stepVision;

  /// No description provided for @stepValidate.
  ///
  /// In en, this message translates to:
  /// **'Validate'**
  String get stepValidate;

  /// No description provided for @stepCalculate.
  ///
  /// In en, this message translates to:
  /// **'Calculate'**
  String get stepCalculate;

  /// No description provided for @actions.
  ///
  /// In en, this message translates to:
  /// **'Actions'**
  String get actions;

  /// No description provided for @plansSection.
  ///
  /// In en, this message translates to:
  /// **'Plans'**
  String get plansSection;

  /// No description provided for @plansCount.
  ///
  /// In en, this message translates to:
  /// **'{count} plan(s) processed'**
  String plansCount(int count);

  /// No description provided for @planLabel.
  ///
  /// In en, this message translates to:
  /// **'Plan {id}'**
  String planLabel(String id);

  /// No description provided for @exportHint.
  ///
  /// In en, this message translates to:
  /// **'Files download to your device and open in your PDF or spreadsheet app.'**
  String get exportHint;

  /// No description provided for @exportSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved {filename} — open from your Downloads or file manager.'**
  String exportSaved(String filename);

  /// No description provided for @whatsAppShareText.
  ///
  /// In en, this message translates to:
  /// **'Kammut AI — Bill of Quantities'**
  String get whatsAppShareText;

  /// No description provided for @renameProject.
  ///
  /// In en, this message translates to:
  /// **'Rename project'**
  String get renameProject;

  /// No description provided for @projectName.
  ///
  /// In en, this message translates to:
  /// **'Project name'**
  String get projectName;

  /// No description provided for @projectRenamed.
  ///
  /// In en, this message translates to:
  /// **'Project renamed'**
  String get projectRenamed;

  /// No description provided for @uploadingFiles.
  ///
  /// In en, this message translates to:
  /// **'Uploading file {current} of {total}…'**
  String uploadingFiles(int current, int total);

  /// No description provided for @filesQueued.
  ///
  /// In en, this message translates to:
  /// **'{count} files queued for analysis'**
  String filesQueued(int count);

  /// No description provided for @analyzingPlans.
  ///
  /// In en, this message translates to:
  /// **'Analyzing {done}/{total} plans…'**
  String analyzingPlans(int done, int total);

  /// No description provided for @uploadComplete.
  ///
  /// In en, this message translates to:
  /// **'All {count} files processed'**
  String uploadComplete(int count);

  /// No description provided for @uploadPartialFail.
  ///
  /// In en, this message translates to:
  /// **'{done} done, {failed} failed'**
  String uploadPartialFail(int done, int failed);

  /// No description provided for @brandKammut.
  ///
  /// In en, this message translates to:
  /// **'Kammut'**
  String get brandKammut;

  /// No description provided for @brandAi.
  ///
  /// In en, this message translates to:
  /// **'AI'**
  String get brandAi;

  /// No description provided for @beta.
  ///
  /// In en, this message translates to:
  /// **'Beta'**
  String get beta;

  /// No description provided for @projectsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Your plan folders'**
  String get projectsSubtitle;

  /// No description provided for @tabPlan.
  ///
  /// In en, this message translates to:
  /// **'Plan'**
  String get tabPlan;

  /// No description provided for @tabAi.
  ///
  /// In en, this message translates to:
  /// **'AI'**
  String get tabAi;

  /// No description provided for @tabBoq.
  ///
  /// In en, this message translates to:
  /// **'BOQ'**
  String get tabBoq;

  /// No description provided for @tabExport.
  ///
  /// In en, this message translates to:
  /// **'Export'**
  String get tabExport;

  /// No description provided for @tapRoomHint.
  ///
  /// In en, this message translates to:
  /// **'👆 Tap a room to rename or view details'**
  String get tapRoomHint;

  /// No description provided for @planCanvasHint.
  ///
  /// In en, this message translates to:
  /// **'Drag to pan · pinch to zoom'**
  String get planCanvasHint;

  /// No description provided for @planRoomCount.
  ///
  /// In en, this message translates to:
  /// **'{count} rooms'**
  String planRoomCount(int count);

  /// No description provided for @siStandard.
  ///
  /// In en, this message translates to:
  /// **'SI Standard'**
  String get siStandard;

  /// No description provided for @claudeVision.
  ///
  /// In en, this message translates to:
  /// **'Claude Opus Vision'**
  String get claudeVision;

  /// No description provided for @claudeVisionSub.
  ///
  /// In en, this message translates to:
  /// **'Reads Israeli plans (Hebrew labels) with Claude Opus'**
  String get claudeVisionSub;

  /// No description provided for @analyzePlans.
  ///
  /// In en, this message translates to:
  /// **'Analyze plans'**
  String get analyzePlans;

  /// No description provided for @aiStepScan.
  ///
  /// In en, this message translates to:
  /// **'Scanning PDF…'**
  String get aiStepScan;

  /// No description provided for @aiStepScale.
  ///
  /// In en, this message translates to:
  /// **'Detecting scale 1:50…'**
  String get aiStepScale;

  /// No description provided for @aiStepWalls.
  ///
  /// In en, this message translates to:
  /// **'Identifying walls & openings…'**
  String get aiStepWalls;

  /// No description provided for @aiStepRooms.
  ///
  /// In en, this message translates to:
  /// **'Extracting rooms…'**
  String get aiStepRooms;

  /// No description provided for @aiStepBeams.
  ///
  /// In en, this message translates to:
  /// **'Detecting beams CON 3A…'**
  String get aiStepBeams;

  /// No description provided for @aiStepBoq.
  ///
  /// In en, this message translates to:
  /// **'Building BOQ…'**
  String get aiStepBoq;

  /// No description provided for @filesBadge.
  ///
  /// In en, this message translates to:
  /// **'{count} files'**
  String filesBadge(int count);

  /// No description provided for @filterAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get filterAll;

  /// No description provided for @filterConcrete.
  ///
  /// In en, this message translates to:
  /// **'Concrete'**
  String get filterConcrete;

  /// No description provided for @filterBlocks.
  ///
  /// In en, this message translates to:
  /// **'Blocks'**
  String get filterBlocks;

  /// No description provided for @filterSteel.
  ///
  /// In en, this message translates to:
  /// **'Steel'**
  String get filterSteel;

  /// No description provided for @filterTiles.
  ///
  /// In en, this message translates to:
  /// **'Tiles'**
  String get filterTiles;

  /// No description provided for @colAccuracy.
  ///
  /// In en, this message translates to:
  /// **'Acc.'**
  String get colAccuracy;

  /// No description provided for @boqEmpty.
  ///
  /// In en, this message translates to:
  /// **'Run calculations to generate BOQ'**
  String get boqEmpty;

  /// No description provided for @boqBasedOnRooms.
  ///
  /// In en, this message translates to:
  /// **'Calculated from {count} rooms using SI engineering formulas'**
  String boqBasedOnRooms(int count);

  /// No description provided for @boqAccuracyTitle.
  ///
  /// In en, this message translates to:
  /// **'BOQ confidence: {score}%'**
  String boqAccuracyTitle(int score);

  /// No description provided for @boqAccuracyHigh.
  ///
  /// In en, this message translates to:
  /// **'Detection looks solid — still verify critical counts before ordering.'**
  String get boqAccuracyHigh;

  /// No description provided for @boqAccuracyMedium.
  ///
  /// In en, this message translates to:
  /// **'Some lines need a closer look — tap a % to see why.'**
  String get boqAccuracyMedium;

  /// No description provided for @boqAccuracyLow.
  ///
  /// In en, this message translates to:
  /// **'Low overall confidence — tap any line to see what\'s uncertain.'**
  String get boqAccuracyLow;

  /// No description provided for @boqContingencyNote.
  ///
  /// In en, this message translates to:
  /// **'Includes ~{percent}% contingency + material waste so takeoff is less likely to run short.'**
  String boqContingencyNote(int percent);

  /// No description provided for @boqWhyLowAccuracy.
  ///
  /// In en, this message translates to:
  /// **'Why this score?'**
  String get boqWhyLowAccuracy;

  /// No description provided for @boqTapLineForAccuracy.
  ///
  /// In en, this message translates to:
  /// **'Tap any line to see why that confidence %'**
  String get boqTapLineForAccuracy;

  /// No description provided for @boqItemAccuracyTitle.
  ///
  /// In en, this message translates to:
  /// **'{score}% confidence'**
  String boqItemAccuracyTitle(int score);

  /// No description provided for @boqItemAccuracyWhy.
  ///
  /// In en, this message translates to:
  /// **'Why this number?'**
  String get boqItemAccuracyWhy;

  /// No description provided for @boqItemAccuracyClose.
  ///
  /// In en, this message translates to:
  /// **'Got it'**
  String get boqItemAccuracyClose;

  /// No description provided for @boqRoomBreakdown.
  ///
  /// In en, this message translates to:
  /// **'Breakdown by room'**
  String get boqRoomBreakdown;

  /// No description provided for @totalSummary.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get totalSummary;

  /// No description provided for @exportPdfShort.
  ///
  /// In en, this message translates to:
  /// **'Export PDF'**
  String get exportPdfShort;

  /// No description provided for @roomName.
  ///
  /// In en, this message translates to:
  /// **'Room'**
  String get roomName;

  /// No description provided for @roomRenameHint.
  ///
  /// In en, this message translates to:
  /// **'Room details will appear in BOQ after calculation.'**
  String get roomRenameHint;

  /// No description provided for @deleteProject.
  ///
  /// In en, this message translates to:
  /// **'Delete project'**
  String get deleteProject;

  /// No description provided for @deleteProjectConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete \"{title}\"? The project will be hidden from your list but kept on the server.'**
  String deleteProjectConfirm(String title);

  /// No description provided for @projectDeleted.
  ///
  /// In en, this message translates to:
  /// **'Project deleted'**
  String get projectDeleted;

  /// No description provided for @ok.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get ok;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'he'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
    case 'he':
      return AppLocalizationsHe();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
