import 'package:flutter/material.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../theme/app_theme.dart';

class KammutAppHeader extends StatelessWidget {
  const KammutAppHeader({
    super.key,
    this.subtitle,
    this.meta,
    this.showBack = false,
    this.onBack,
    this.trailing,
    this.compact = false,
  });

  final String? subtitle;
  final String? meta;
  final bool showBack;
  final VoidCallback? onBack;
  final Widget? trailing;
  /// Hide subtitle line — used on project list home.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Container(
      padding: const EdgeInsets.fromLTRB(8, 6, 12, 6),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: AppTheme.cardBorder.withValues(alpha: 0.5))),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (showBack)
            IconButton(
              icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 18),
              onPressed: onBack ?? () => Navigator.maybePop(context),
              padding: EdgeInsets.zero,
              constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
              visualDensity: VisualDensity.compact,
            )
          else
            const SizedBox(width: 4),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                RichText(
                  overflow: TextOverflow.ellipsis,
                  maxLines: 1,
                  text: TextSpan(
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                    children: [
                      TextSpan(text: l10n.brandKammut, style: const TextStyle(color: AppTheme.textPrimary)),
                      TextSpan(text: ' ${l10n.brandAi}', style: const TextStyle(color: AppTheme.accentBright)),
                    ],
                  ),
                ),
                if (!compact && subtitle != null)
                  Text(
                    subtitle!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AppTheme.textSecondary),
                  ),
                if (!compact && meta != null && meta!.isNotEmpty)
                  Text(
                    meta!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 11, color: AppTheme.textMuted),
                  ),
              ],
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}
