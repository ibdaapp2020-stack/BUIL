import 'package:flutter/material.dart';

/// Wraps [child] with correct text direction for the active locale.
class LocaleDirection extends StatelessWidget {
  const LocaleDirection({super.key, required this.locale, required this.child});

  final Locale locale;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final dir = locale.languageCode == 'he' ? TextDirection.rtl : TextDirection.ltr;
    return Directionality(textDirection: dir, child: child);
  }
}
