import 'dart:ui';

import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class KammutDialog {
  static Future<bool?> confirm(
    BuildContext context, {
    required String title,
    required String message,
    String? confirmLabel,
    String? cancelLabel,
    bool destructive = false,
    String icon = '⚡',
  }) {
    return showGeneralDialog<bool>(
      context: context,
      barrierDismissible: true,
      barrierLabel: title,
      barrierColor: Colors.black.withValues(alpha: 0.55),
      transitionDuration: const Duration(milliseconds: 280),
      pageBuilder: (ctx, _, _) => const SizedBox.shrink(),
      transitionBuilder: (ctx, anim, _, _) {
        final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
        return Opacity(
          opacity: curved.value,
          child: Transform.scale(
            scale: 0.92 + curved.value * 0.08,
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 6 * curved.value, sigmaY: 6 * curved.value),
              child: Center(
                child: _DialogShell(
                  icon: destructive ? '🗑️' : icon,
                  title: title,
                  child: Text(
                    message,
                    style: const TextStyle(color: AppTheme.textSecondary, fontSize: 14, height: 1.45),
                  ),
                  actions: [
                    _DialogBtn(
                      label: cancelLabel ?? 'Cancel',
                      outlined: true,
                      onTap: () => Navigator.pop(ctx, false),
                    ),
                    _DialogBtn(
                      label: confirmLabel ?? 'OK',
                      destructive: destructive,
                      onTap: () => Navigator.pop(ctx, true),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  static Future<String?> prompt(
    BuildContext context, {
    required String title,
    String? initialValue,
    String? label,
    String? hint,
    String? confirmLabel,
    String? cancelLabel,
    String icon = '✏️',
    int maxLines = 1,
  }) {
    final controller = TextEditingController(text: initialValue ?? '');
    return showGeneralDialog<String>(
      context: context,
      barrierDismissible: true,
      barrierLabel: title,
      barrierColor: Colors.black.withValues(alpha: 0.55),
      transitionDuration: const Duration(milliseconds: 280),
      pageBuilder: (ctx, _, _) => const SizedBox.shrink(),
      transitionBuilder: (ctx, anim, _, _) {
        final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
        return Opacity(
          opacity: curved.value,
          child: Transform.scale(
            scale: 0.92 + curved.value * 0.08,
            child: Center(
              child: _DialogShell(
                icon: icon,
                title: title,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (hint != null) ...[
                      Text(hint, style: const TextStyle(color: AppTheme.textMuted, fontSize: 12)),
                      const SizedBox(height: 12),
                    ],
                    TextField(
                      controller: controller,
                      autofocus: true,
                      maxLines: maxLines,
                      decoration: InputDecoration(labelText: label),
                    ),
                  ],
                ),
                actions: [
                  _DialogBtn(
                    label: cancelLabel ?? 'Cancel',
                    outlined: true,
                    onTap: () => Navigator.pop(ctx),
                  ),
                  _DialogBtn(
                    label: confirmLabel ?? 'Save',
                    onTap: () => Navigator.pop(ctx, controller.text.trim()),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  static Future<Map<String, String>?> promptTwoFields(
    BuildContext context, {
    required String title,
    required String firstLabel,
    required String secondLabel,
    String firstValue = '',
    String secondValue = '',
    String? confirmLabel,
    String? cancelLabel,
    String icon = '📐',
  }) {
    final first = TextEditingController(text: firstValue);
    final second = TextEditingController(text: secondValue);
    return showGeneralDialog<Map<String, String>>(
      context: context,
      barrierDismissible: true,
      barrierLabel: title,
      barrierColor: Colors.black.withValues(alpha: 0.55),
      transitionDuration: const Duration(milliseconds: 280),
      pageBuilder: (ctx, _, _) => const SizedBox.shrink(),
      transitionBuilder: (ctx, anim, _, _) {
        final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
        return Opacity(
          opacity: curved.value,
          child: Transform.scale(
            scale: 0.92 + curved.value * 0.08,
            child: Center(
              child: _DialogShell(
                icon: icon,
                title: title,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    TextField(controller: first, decoration: InputDecoration(labelText: firstLabel)),
                    const SizedBox(height: 12),
                    TextField(controller: second, decoration: InputDecoration(labelText: secondLabel)),
                  ],
                ),
                actions: [
                  _DialogBtn(
                    label: cancelLabel ?? 'Cancel',
                    outlined: true,
                    onTap: () => Navigator.pop(ctx),
                  ),
                  _DialogBtn(
                    label: confirmLabel ?? 'Save',
                    onTap: () => Navigator.pop(ctx, {
                      'first': first.text.trim(),
                      'second': second.text.trim(),
                    }),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  static Future<void> alert(
    BuildContext context, {
    required String title,
    required String message,
    String? okLabel,
    String icon = '💡',
  }) {
    return showGeneralDialog<void>(
      context: context,
      barrierDismissible: true,
      barrierLabel: title,
      barrierColor: Colors.black.withValues(alpha: 0.55),
      transitionDuration: const Duration(milliseconds: 280),
      pageBuilder: (ctx, _, _) => const SizedBox.shrink(),
      transitionBuilder: (ctx, anim, _, _) {
        final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
        return Opacity(
          opacity: curved.value,
          child: Transform.scale(
            scale: 0.92 + curved.value * 0.08,
            child: Center(
              child: _DialogShell(
                icon: icon,
                title: title,
                child: Text(
                  message,
                  style: const TextStyle(color: AppTheme.textSecondary, fontSize: 14, height: 1.45),
                ),
                actions: [
                  _DialogBtn(
                    label: okLabel ?? 'OK',
                    onTap: () => Navigator.pop(ctx),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _DialogShell extends StatelessWidget {
  const _DialogShell({
    required this.icon,
    required this.title,
    required this.child,
    required this.actions,
  });

  final String icon;
  final String title;
  final Widget child;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: Container(
        width: MediaQuery.sizeOf(context).width * 0.88,
        constraints: const BoxConstraints(maxWidth: 400),
        margin: const EdgeInsets.symmetric(horizontal: 24),
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
        decoration: BoxDecoration(
          color: AppTheme.card,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: AppTheme.accent.withValues(alpha: 0.35)),
          boxShadow: [
            BoxShadow(
              color: AppTheme.accent.withValues(alpha: 0.12),
              blurRadius: 32,
              offset: const Offset(0, 12),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: AppTheme.accent.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Center(child: Text(icon, style: const TextStyle(fontSize: 20))),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      color: AppTheme.textPrimary,
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            child,
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                for (var i = 0; i < actions.length; i++) ...[
                  if (i > 0) const SizedBox(width: 8),
                  actions[i],
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _DialogBtn extends StatelessWidget {
  const _DialogBtn({
    required this.label,
    required this.onTap,
    this.outlined = false,
    this.destructive = false,
  });

  final String label;
  final VoidCallback onTap;
  final bool outlined;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    if (outlined) {
      return OutlinedButton(
        onPressed: onTap,
        style: OutlinedButton.styleFrom(
          foregroundColor: AppTheme.textSecondary,
          side: const BorderSide(color: AppTheme.cardBorder),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
        child: Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
      );
    }

    final bg = destructive ? AppTheme.error : AppTheme.accent;
    return FilledButton(
      onPressed: onTap,
      style: FilledButton.styleFrom(
        backgroundColor: bg,
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
    );
  }
}
