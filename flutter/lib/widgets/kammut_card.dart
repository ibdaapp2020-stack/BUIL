import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class KammutCard extends StatelessWidget {
  const KammutCard({super.key, required this.child, this.padding = const EdgeInsets.all(16)});

  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(padding: padding, child: child),
    );
  }
}

class SectionHeader extends StatelessWidget {
  const SectionHeader({super.key, required this.title, this.subtitle, this.trailing});

  final String title;
  final String? subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              if (subtitle != null)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(subtitle!, style: Theme.of(context).textTheme.bodySmall),
                ),
            ],
          ),
        ),
        if (trailing != null) trailing!,
      ],
    );
  }
}

IconData statusIcon(String? status) {
  return switch (status) {
    'done' => Icons.check_circle_rounded,
    'failed' => Icons.error_rounded,
    'processing' => Icons.autorenew_rounded,
    _ => Icons.hourglass_top_rounded,
  };
}

Color statusColor(String? status) {
  return switch (status) {
    'done' => AppTheme.success,
    'failed' => AppTheme.error,
    'processing' => AppTheme.accent,
    _ => AppTheme.warning,
  };
}
