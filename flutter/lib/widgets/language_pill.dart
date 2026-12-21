import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/locale_provider.dart';
import '../theme/app_theme.dart';

class LanguageDropdown extends ConsumerWidget {
  const LanguageDropdown({super.key});

  static const _options = [
    (Locale('he'), '🇮🇱', 'HE'),
    (Locale('en'), '🌐', 'EN'),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final locale = ref.watch(localeProvider);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10),
      decoration: BoxDecoration(
        color: AppTheme.surfaceElevated,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppTheme.cardBorder),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<Locale>(
          value: locale,
          isDense: true,
          icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: AppTheme.textMuted),
          dropdownColor: AppTheme.surfaceElevated,
          borderRadius: BorderRadius.circular(10),
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppTheme.textPrimary),
          items: _options
              .map(
                (o) => DropdownMenuItem(
                  value: o.$1,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(o.$2, style: const TextStyle(fontSize: 14)),
                      const SizedBox(width: 6),
                      Text(o.$3),
                    ],
                  ),
                ),
              )
              .toList(),
          onChanged: (loc) {
            if (loc != null) ref.read(localeProvider.notifier).setLocale(loc);
          },
        ),
      ),
    );
  }
}
