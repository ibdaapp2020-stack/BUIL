import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../providers/providers.dart';
import '../../services/api_client.dart';
import '../../services/app_logger.dart';
import '../../widgets/kammut_dialog.dart';
import '../../theme/app_theme.dart';

class PlanViewerWidget extends ConsumerStatefulWidget {
  const PlanViewerWidget({super.key, required this.projectId, required this.planId});
  final String projectId;
  final String planId;

  @override
  ConsumerState<PlanViewerWidget> createState() => _PlanViewerWidgetState();
}

class _PlanViewerWidgetState extends ConsumerState<PlanViewerWidget> {
  final _log = AppLogger('PlanViewer');
  List<dynamic> _elements = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    _log.d('load elements', widget.planId);
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = ref.read(apiClientProvider);
    try {
      await api.init();
      final data = await api.get('/projects/${widget.projectId}/plan/${widget.planId}/elements');
      if (mounted) {
        setState(() {
          _elements = data['elements'] as List? ?? [];
          _loading = false;
        });
      }
      _log.d('elements loaded', '${_elements.length}');
    } catch (e, st) {
      _log.e('load failed', e, st);
      if (mounted) {
        setState(() {
          _error = e is ApiException ? e.message : e.toString();
          _loading = false;
        });
      }
    }
  }

  Color _colorFor(dynamic el) {
    final score = (el['confidenceScore'] as num?)?.toDouble() ?? 0;
    if (score >= 90) return Colors.green;
    if (score >= 70) return Colors.amber;
    return Colors.red;
  }

  Future<void> _batchConfirm() async {
    final ids = _elements
        .where((e) {
          final s = (e['confidenceScore'] as num?)?.toDouble() ?? 0;
          return s >= 70 && s < 90;
        })
        .map((e) => e['id'])
        .toList();
    if (ids.isEmpty) return;
    final api = ref.read(apiClientProvider);
    await api.post('/projects/${widget.projectId}/plan/${widget.planId}/elements/batch-confirm', {
      'elementIds': ids,
    });
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    if (_loading) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: Center(child: CircularProgressIndicator()),
      );
    }

    if (_error != null) {
      return Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: AppTheme.error)),
            const SizedBox(height: 12),
            TextButton.icon(
              onPressed: _load,
              icon: const Icon(Icons.refresh_rounded, size: 18),
              label: Text(l10n.tryAgain),
            ),
          ],
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(l10n.validateElements, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
            TextButton(onPressed: _batchConfirm, child: Text(l10n.confirmBatch)),
          ],
        ),
        SizedBox(
          height: 200,
          child: Container(
            decoration: BoxDecoration(
              border: Border.all(color: AppTheme.cardBorder),
              color: AppTheme.surfaceElevated,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Stack(
              children: _elements.map((el) {
                final geom = el['geometry'] as Map<String, dynamic>?;
                final bbox = geom?['bbox'] as List?;
                if (bbox == null || bbox.length < 4) return const SizedBox.shrink();
                return Positioned(
                  left: (bbox[0] as num).toDouble(),
                  top: (bbox[1] as num).toDouble(),
                  width: ((bbox[2] as num) - (bbox[0] as num)).toDouble().abs(),
                  height: ((bbox[3] as num) - (bbox[1] as num)).toDouble().abs(),
                  child: GestureDetector(
                    onTap: () => _confirmElement(el),
                    child: Container(
                      decoration: BoxDecoration(
                        color: _colorFor(el).withValues(alpha: 0.35),
                        border: Border.all(color: _colorFor(el), width: 2),
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
        ),
        const SizedBox(height: 8),
        ..._elements.map((el) => ListTile(
              dense: true,
              leading: CircleAvatar(backgroundColor: _colorFor(el), radius: 8),
              title: Text('${el['type']} — ${el['confidenceScore']}%'),
              subtitle: Text(el['status']?.toString() ?? ''),
              onTap: () => _confirmElement(el),
            )),
      ],
    );
  }

  Future<void> _confirmElement(dynamic el) async {
    final score = (el['confidenceScore'] as num?)?.toDouble() ?? 0;
    if (score < 70) {
      final dims = await _showEditDialog();
      if (dims == null) return;
      final api = ref.read(apiClientProvider);
      await api.post(
        '/projects/${widget.projectId}/plan/${widget.planId}/elements/${el['id']}/confirm',
        {'action': 'edit', 'corrected_dimensions': dims},
      );
    } else {
      final api = ref.read(apiClientProvider);
      await api.post(
        '/projects/${widget.projectId}/plan/${widget.planId}/elements/${el['id']}/confirm',
        {'action': 'accept'},
      );
    }
    await _load();
  }

  Future<Map<String, dynamic>?> _showEditDialog() async {
    final l10n = AppLocalizations.of(context)!;
    final values = await KammutDialog.promptTwoFields(
      context,
      title: l10n.enterDimensions,
      firstLabel: l10n.widthM,
      secondLabel: l10n.heightM,
      firstValue: '0.9',
      secondValue: '2.8',
      confirmLabel: l10n.save,
      cancelLabel: l10n.cancel,
    );
    if (values == null) return null;
    return {
      'width_m': double.tryParse(values['first'] ?? ''),
      'height_m': double.tryParse(values['second'] ?? ''),
    };
  }
}
