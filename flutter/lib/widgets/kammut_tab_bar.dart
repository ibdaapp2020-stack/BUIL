import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class KammutTabItem {
  const KammutTabItem({required this.label, required this.icon});
  final String label;
  final String icon;
}

class KammutTabBar extends StatelessWidget {
  const KammutTabBar({
    super.key,
    required this.tabs,
    required this.index,
    required this.onChanged,
  });

  final List<KammutTabItem> tabs;
  final int index;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 6, 12, 8),
      child: Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: AppTheme.surfaceElevated,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppTheme.cardBorder.withValues(alpha: 0.7)),
        ),
        child: Row(
          children: List.generate(tabs.length, (i) {
            final active = i == index;
            final tab = tabs[i];
            return Expanded(
              child: GestureDetector(
                onTap: () => onChanged(i),
                behavior: HitTestBehavior.opaque,
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  curve: Curves.easeOutCubic,
                  padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
                  decoration: BoxDecoration(
                    color: active ? AppTheme.accent.withValues(alpha: 0.22) : Colors.transparent,
                    borderRadius: BorderRadius.circular(10),
                    border: active
                        ? Border.all(color: AppTheme.accent.withValues(alpha: 0.45))
                        : null,
                    boxShadow: active
                        ? [
                            BoxShadow(
                              color: AppTheme.accent.withValues(alpha: 0.12),
                              blurRadius: 8,
                              offset: const Offset(0, 2),
                            ),
                          ]
                        : null,
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(tab.icon, style: TextStyle(fontSize: active ? 17 : 15)),
                      const SizedBox(height: 3),
                      Text(
                        tab.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: active ? FontWeight.w800 : FontWeight.w500,
                          color: active ? AppTheme.accentBright : AppTheme.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }),
        ),
      ),
    );
  }
}
