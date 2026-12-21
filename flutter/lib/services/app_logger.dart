import 'package:flutter/foundation.dart';

/// Lightweight logger — output visible in `flutter run` / logcat / Xcode console.
class AppLogger {
  AppLogger(this.tag);

  final String tag;

  void d(String message, [Object? detail]) {
    debugPrint('[Kammut/$tag] $message${detail != null ? ' | $detail' : ''}');
  }

  void e(String message, [Object? error, StackTrace? stack]) {
    debugPrint('[Kammut/$tag] ERROR: $message${error != null ? ' | $error' : ''}');
    if (stack != null && kDebugMode) {
      debugPrint(stack.toString());
    }
  }
}
