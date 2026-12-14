import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import '../../../providers/providers.dart';
import '../../../services/api_client.dart';
import '../../../theme/app_theme.dart';
import '../../../widgets/kammut_toast.dart';
import '../../../utils/boq_helpers.dart';

class ExportTab extends ConsumerStatefulWidget {
  const ExportTab({super.key, required this.projectId, required this.boqItems});

  final String projectId;
  final List<dynamic> boqItems;

  @override
  ConsumerState<ExportTab> createState() => _ExportTabState();
}

class _ExportTabState extends ConsumerState<ExportTab> {
  String? _busy;

  Future<File> _save(String type) async {
    final api = ref.read(apiClientProvider);
    final lang = Localizations.localeOf(context).languageCode;
    final result = await api.downloadExport(widget.projectId, type, lang: lang);
    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/${result.filename}');
    await file.writeAsBytes(result.bytes, flush: true);
    return file;
  }

  Future<void> _openFile(File file, String type) async {
    final l10n = AppLocalizations.of(context)!;
    final mime = type == 'excel'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'application/pdf';

    final opened = await OpenFilex.open(file.path, type: mime);
    if (!mounted) return;

    if (opened.type != ResultType.done) {
      await SharePlus.instance.share(
        ShareParams(
          files: [XFile(file.path, mimeType: mime, name: file.path.split('/').last)],
          text: l10n.exportHint,
        ),
      );
    }

    if (!mounted) return;
    KammutToast.success(context, l10n.exportSaved(file.path.split('/').last));
  }

  Future<void> _export(String type) async {
    setState(() => _busy = type);
    try {
      final file = await _save(type);
      await _openFile(file, type);
    } catch (e) {
      if (mounted) {
        KammutToast.error(context, e is ApiException ? e.message : e.toString());
      }
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _whatsapp() async {
    final l10n = AppLocalizations.of(context)!;
    setState(() => _busy = 'wa');
    try {
      final file = await _save('pdf');
      await SharePlus.instance.share(
        ShareParams(
          files: [XFile(file.path, mimeType: 'application/pdf')],
          text: l10n.whatsAppShareText,
        ),
      );
    } catch (e) {
      if (mounted) KammutToast.error(context, e.toString());
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Map<String, ({double qty, String unit, Color color, String emoji})> _totals() {
    final map = <String, ({double qty, String unit, Color color, String emoji})>{};
    for (final raw in widget.boqItems) {
      final m = raw as Map<String, dynamic>;
      final desc = boqLineDescription(m);
      final cat = boqCategory(desc);
      final qty = (m['quantity'] as num?)?.toDouble() ?? 0;
      final unit = m['unit']?.toString() ?? '';
      final key = switch (cat) {
        'concrete' => 'concrete',
        'blocks' => 'blocks',
        'steel' => 'steel',
        'tiles' => 'tiles',
        _ => 'other',
      };
      final existing = map[key];
      map[key] = (
        qty: (existing?.qty ?? 0) + qty,
        unit: unit.isNotEmpty ? unit : (existing?.unit ?? ''),
        color: existing?.color ?? AppTheme.accentBright,
        emoji: existing?.emoji ?? boqEmoji(desc),
      );
    }
    return map;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final busy = _busy != null;
    final totals = _totals();

    final isHe = Localizations.localeOf(context).languageCode == 'he';
    final unitM3 = isHe ? 'מ"ק' : 'm³';
    final unitPcs = isHe ? "יח'" : 'pcs';
    final unitKg = isHe ? 'ק"ג' : 'kg';
    final unitM2 = isHe ? 'מ"ר' : 'm²';

    final statCards = [
      if (totals['concrete'] != null)
        _Stat(l10n.filterConcrete, totals['concrete']!.emoji, formatQty(totals['concrete']!.qty), unitM3, AppTheme.cyan),
      if (totals['blocks'] != null)
        _Stat(l10n.filterBlocks, totals['blocks']!.emoji, formatQty(totals['blocks']!.qty), unitPcs, AppTheme.gold),
      if (totals['steel'] != null)
        _Stat(l10n.filterSteel, totals['steel']!.emoji, formatQty(totals['steel']!.qty), unitKg, AppTheme.purple),
      if (totals['tiles'] != null)
        _Stat(l10n.filterTiles, totals['tiles']!.emoji, formatQty(totals['tiles']!.qty), unitM2, AppTheme.green),
    ];

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Expanded(
              child: _ActionBtn(
                label: l10n.exportPdfShort,
                icon: '📄',
                color: AppTheme.accent,
                loading: _busy == 'pdf',
                onTap: busy ? null : () => _export('pdf'),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _ActionBtn(
                label: l10n.exportExcel,
                icon: '📊',
                color: AppTheme.greenDark,
                loading: _busy == 'excel',
                onTap: busy ? null : () => _export('excel'),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _ActionBtn(
                label: l10n.sendWhatsapp,
                icon: '💬',
                color: AppTheme.green,
                loading: _busy == 'wa',
                onTap: busy ? null : _whatsapp,
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppTheme.card,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppTheme.accent.withValues(alpha: 0.35)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(l10n.totalSummary, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: AppTheme.accentBright)),
              const SizedBox(height: 14),
              if (statCards.isEmpty)
                Text(l10n.boqEmpty, style: Theme.of(context).textTheme.bodyMedium)
              else
                GridView.count(
                  crossAxisCount: 3,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: 0.95,
                  children: statCards.map((s) => _StatCard(stat: s)).toList(),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Stat {
  const _Stat(this.label, this.emoji, this.value, this.unit, this.color);
  final String label;
  final String emoji;
  final String value;
  final String unit;
  final Color color;
}

class _StatCard extends StatelessWidget {
  const _StatCard({required this.stat});
  final _Stat stat;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppTheme.surfaceElevated,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: stat.color.withValues(alpha: 0.35)),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(stat.emoji, style: const TextStyle(fontSize: 20)),
          const SizedBox(height: 4),
          Text(stat.label, style: const TextStyle(fontSize: 10, color: AppTheme.textMuted)),
          Text(
            stat.value,
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: stat.color),
          ),
          Text(stat.unit, style: const TextStyle(fontSize: 10, color: AppTheme.textMuted)),
        ],
      ),
    );
  }
}

class _ActionBtn extends StatelessWidget {
  const _ActionBtn({
    required this.label,
    required this.icon,
    required this.color,
    required this.loading,
    required this.onTap,
  });

  final String label;
  final String icon;
  final Color color;
  final bool loading;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: color,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
          child: Column(
            children: [
              if (loading)
                const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
              else
                Text(icon, style: const TextStyle(fontSize: 20)),
              const SizedBox(height: 4),
              Text(
                label,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Colors.white),
                maxLines: 2,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
