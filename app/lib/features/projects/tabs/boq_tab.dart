import 'package:flutter/material.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../utils/boq_helpers.dart';

class BoqTab extends StatefulWidget {
  const BoqTab({
    super.key,
    required this.items,
    required this.breakdown,
    required this.roomCount,
    required this.loading,
    required this.onRefresh,
  });

  final List<dynamic> items;
  final List<dynamic> breakdown;
  final int roomCount;
  final bool loading;
  final VoidCallback onRefresh;

  @override
  State<BoqTab> createState() => _BoqTabState();
}

class _BoqTabState extends State<BoqTab> {
  String _filter = 'all';
  bool _showRoomDetail = false;

  Map<String, List<Map<String, dynamic>>> _groupByRoom() {
    final map = <String, List<Map<String, dynamic>>>{};
    for (final raw in widget.breakdown) {
      final m = raw as Map<String, dynamic>;
      final room = m['roomName']?.toString() ?? 'כללי';
      map.putIfAbsent(room, () => []).add(m);
    }
    return map;
  }

  Color _levelColor(String? level, int score) {
    if (level == 'high' || score >= 85) return AppTheme.success;
    if (level == 'medium' || score >= 70) return AppTheme.accentBright;
    return AppTheme.warning;
  }

  int _lineScore(Map<String, dynamic> m) {
    final acc = m['accuracy'];
    if (acc is Map && acc['score'] is num) {
      return (acc['score'] as num).round();
    }
    return boqAccuracyScore(boqLineDescription(m)).round();
  }

  String? _lineLevel(Map<String, dynamic> m) {
    final acc = m['accuracy'];
    if (acc is Map) return acc['level']?.toString();
    return null;
  }

  List<Map<String, dynamic>> _lineReasons(Map<String, dynamic> m) {
    final acc = m['accuracy'];
    if (acc is! Map) return const [];
    final raw = acc['reasons'];
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((r) => Map<String, dynamic>.from(r))
        .toList();
  }

  Future<void> _showItemAccuracy(Map<String, dynamic> m) async {
    final l10n = AppLocalizations.of(context)!;
    final desc = boqLineDescription(m);
    final score = _lineScore(m);
    final level = _lineLevel(m);
    final color = _levelColor(level, score);
    final reasons = _lineReasons(m);

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppTheme.surfaceElevated,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (ctx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppTheme.cardBorder,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Text(boqEmoji(desc), style: const TextStyle(fontSize: 28)),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            desc,
                            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            l10n.boqItemAccuracyTitle(score),
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 14,
                              color: color,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(
                        color: color.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: color.withValues(alpha: 0.45)),
                      ),
                      child: Text(
                        '$score%',
                        style: TextStyle(fontWeight: FontWeight.w900, color: color, fontSize: 18),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Text(
                  l10n.boqItemAccuracyWhy,
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                ),
                const SizedBox(height: 10),
                if (reasons.isEmpty)
                  Text(
                    score >= 85
                        ? l10n.boqAccuracyHigh
                        : score >= 70
                            ? l10n.boqAccuracyMedium
                            : l10n.boqAccuracyLow,
                    style: const TextStyle(fontSize: 13, height: 1.4, color: AppTheme.textSecondary),
                  )
                else
                  ...reasons.map((r) {
                    final severity = r['severity']?.toString() ?? 'info';
                    final message = r['message']?.toString() ?? '';
                    if (message.isEmpty) return const SizedBox.shrink();
                    final icon = severity == 'critical'
                        ? Icons.error_outline_rounded
                        : severity == 'warn'
                            ? Icons.warning_amber_rounded
                            : Icons.info_outline_rounded;
                    final iconColor = severity == 'critical'
                        ? AppTheme.warning
                        : severity == 'warn'
                            ? AppTheme.accentBright
                            : AppTheme.textMuted;
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(icon, size: 18, color: iconColor),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              message,
                              style: const TextStyle(fontSize: 13, height: 1.4),
                            ),
                          ),
                        ],
                      ),
                    );
                  }),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child: Text(l10n.boqItemAccuracyClose),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final filters = [
      ('all', l10n.filterAll, '📂'),
      ('concrete', l10n.filterConcrete, '🏗️'),
      ('blocks', l10n.filterBlocks, '🧱'),
      ('steel', l10n.filterSteel, '⚙️'),
      ('tiles', l10n.filterTiles, '🔳'),
    ];

    final filtered = widget.items.where((item) {
      if (_filter == 'all') return true;
      final desc = boqLineDescription(Map<String, dynamic>.from(item as Map));
      return boqCategory(desc) == _filter;
    }).toList();

    final byRoom = _groupByRoom();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.roomCount > 0)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: AppTheme.accent.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppTheme.accent.withValues(alpha: 0.35)),
              ),
              child: Row(
                children: [
                  const Text('🧮', style: TextStyle(fontSize: 18)),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      l10n.boqBasedOnRooms(widget.roomCount),
                      style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                    ),
                  ),
                ],
              ),
            ),
          ),
        SizedBox(
          height: 44,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            itemCount: filters.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, i) {
              final f = filters[i];
              final active = _filter == f.$1;
              return FilterChip(
                label: Text('${f.$3} ${f.$2}', style: const TextStyle(fontSize: 12)),
                selected: active,
                onSelected: (_) => setState(() => _filter = f.$1),
                backgroundColor: AppTheme.card,
                selectedColor: AppTheme.accent.withValues(alpha: 0.2),
                side: BorderSide(color: active ? AppTheme.accent : AppTheme.cardBorder),
                checkmarkColor: AppTheme.accentBright,
              );
            },
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          child: Row(
            children: [
              Expanded(child: Text(l10n.colDescription, style: _hdr)),
              SizedBox(width: 64, child: Text(l10n.colQuantity, style: _hdr, textAlign: TextAlign.center)),
              SizedBox(width: 40, child: Text(l10n.colUnit, style: _hdr, textAlign: TextAlign.center)),
              SizedBox(width: 44, child: Text(l10n.colAccuracy, style: _hdr, textAlign: TextAlign.end)),
            ],
          ),
        ),
        Expanded(
          child: widget.loading
              ? const Center(child: CircularProgressIndicator())
              : filtered.isEmpty && byRoom.isEmpty
                  ? Center(child: Text(l10n.boqEmpty, style: Theme.of(context).textTheme.bodyMedium))
                  : RefreshIndicator(
                      onRefresh: () async => widget.onRefresh(),
                      child: ListView(
                        padding: const EdgeInsets.all(16),
                        children: [
                          ...filtered.map((item) {
                            final m = Map<String, dynamic>.from(item as Map);
                            final desc = boqLineDescription(m);
                            final qty = m['quantity'];
                            final unit = m['unit']?.toString() ?? '';
                            final lineScore = _lineScore(m).toDouble();
                            final color = accuracyColor(lineScore);
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: Material(
                                color: AppTheme.card,
                                borderRadius: BorderRadius.circular(12),
                                child: InkWell(
                                  borderRadius: BorderRadius.circular(12),
                                  onTap: () => _showItemAccuracy(m),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                                    decoration: BoxDecoration(
                                      borderRadius: BorderRadius.circular(12),
                                      border: Border.all(
                                        color: lineScore < 70
                                            ? AppTheme.warning.withValues(alpha: 0.55)
                                            : AppTheme.cardBorder,
                                      ),
                                    ),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            '${boqEmoji(desc)} $desc',
                                            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                                          ),
                                        ),
                                        SizedBox(
                                          width: 64,
                                          child: Text(
                                            formatQty(qty as num?),
                                            textAlign: TextAlign.center,
                                            style: const TextStyle(
                                              fontSize: 16,
                                              fontWeight: FontWeight.w800,
                                              color: AppTheme.accentBright,
                                            ),
                                          ),
                                        ),
                                        SizedBox(
                                          width: 40,
                                          child: Text(
                                            unit,
                                            textAlign: TextAlign.center,
                                            style: Theme.of(context).textTheme.bodySmall,
                                          ),
                                        ),
                                        SizedBox(
                                          width: 48,
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.end,
                                            children: [
                                              Row(
                                                mainAxisAlignment: MainAxisAlignment.end,
                                                children: [
                                                  Container(
                                                    width: 8,
                                                    height: 8,
                                                    decoration: BoxDecoration(
                                                      color: color,
                                                      shape: BoxShape.circle,
                                                    ),
                                                  ),
                                                  const SizedBox(width: 4),
                                                  Text(
                                                    '${lineScore.toInt()}%',
                                                    style: TextStyle(
                                                      fontSize: 11,
                                                      fontWeight: FontWeight.w700,
                                                      color: color,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                              const Icon(Icons.info_outline, size: 14, color: AppTheme.textMuted),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                            );
                          }),
                          if (byRoom.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            InkWell(
                              onTap: () => setState(() => _showRoomDetail = !_showRoomDetail),
                              borderRadius: BorderRadius.circular(12),
                              child: Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: AppTheme.surfaceElevated,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: AppTheme.cardBorder),
                                ),
                                child: Row(
                                  children: [
                                    Text(
                                      l10n.boqRoomBreakdown,
                                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                                    ),
                                    const Spacer(),
                                    Icon(
                                      _showRoomDetail ? Icons.expand_less : Icons.expand_more,
                                      color: AppTheme.textMuted,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            if (_showRoomDetail) ...[
                              const SizedBox(height: 8),
                              ...byRoom.entries.map((entry) {
                                return Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: Container(
                                    padding: const EdgeInsets.all(12),
                                    decoration: BoxDecoration(
                                      color: AppTheme.card,
                                      borderRadius: BorderRadius.circular(12),
                                      border: Border.all(color: AppTheme.cardBorder),
                                    ),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.stretch,
                                      children: [
                                        Text(
                                          '🏠 ${entry.key}',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w800,
                                            fontSize: 13,
                                            color: AppTheme.accentBright,
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                        ...entry.value.map((line) {
                                          final desc = line['description']?.toString() ?? '';
                                          final qty = line['quantity'];
                                          final unit = line['unit']?.toString() ?? '';
                                          return Padding(
                                            padding: const EdgeInsets.only(bottom: 4),
                                            child: Row(
                                              children: [
                                                Expanded(child: Text(desc, style: const TextStyle(fontSize: 12))),
                                                Text(
                                                  '${formatQty(qty as num?)} $unit',
                                                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                                                ),
                                              ],
                                            ),
                                          );
                                        }),
                                      ],
                                    ),
                                  ),
                                );
                              }),
                            ],
                          ],
                        ],
                      ),
                    ),
        ),
      ],
    );
  }

  static const _hdr = TextStyle(fontSize: 11, color: AppTheme.textMuted, fontWeight: FontWeight.w600);
}
