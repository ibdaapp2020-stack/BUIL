import 'package:kammut_ai/l10n/app_localizations.dart';

/// Maps backend job error codes (and a few raw messages) to localized copy.
String humanizeJobError(String? raw, AppLocalizations l10n) {
  if (raw == null || raw.trim().isEmpty) return l10n.analysisFailed;
  final code = raw.trim();
  return switch (code) {
    'VISION_JSON_PARSE' => l10n.errVisionJsonParse,
    'VISION_TRUNCATED' => l10n.errVisionTruncated,
    'VISION_EMPTY' => l10n.errVisionEmpty,
    'VISION_NO_RESPONSE' => l10n.errVisionNoResponse,
    'VISION_REQUEST_TOO_LARGE' => l10n.errVisionRequestTooLarge,
    'VISION_RATE_LIMIT' => l10n.errVisionRateLimit,
    'VISION_FAILED' => l10n.analysisFailed,
    'DWG_CONVERSION' => l10n.errDwgConversion,
    'FILE_NOT_FOUND' => l10n.errFileNotFound,
    _ => _fuzzy(code, l10n),
  };
}

String _fuzzy(String code, AppLocalizations l10n) {
  final lower = code.toLowerCase();
  if (lower.contains('json') || lower.contains('position')) {
    return l10n.errVisionJsonParse;
  }
  if (lower.contains('request_too_large') || lower.contains('413')) {
    return l10n.errVisionRequestTooLarge;
  }
  if (lower.contains('rate_limit') || lower.contains('429') || lower.contains('overloaded')) {
    return l10n.errVisionRateLimit;
  }
  if (lower.contains('dwg')) return l10n.errDwgConversion;
  if (lower.contains('timed out') || lower.contains('timeout')) {
    return l10n.analysisTimedOut;
  }
  // Avoid dumping stack traces / Node errors into the UI
  if (code.length > 180 || code.contains('\n') || code.contains(' at ')) {
    return l10n.analysisFailed;
  }
  return code;
}
