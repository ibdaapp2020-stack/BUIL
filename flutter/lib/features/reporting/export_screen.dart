import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import '../../providers/providers.dart';
import '../../services/api_client.dart';
import '../../services/app_logger.dart';
import '../../widgets/kammut_card.dart';
import '../../widgets/kammut_toast.dart';

class ExportScreen extends ConsumerStatefulWidget {
  const ExportScreen({super.key, required this.projectId});
  final String projectId;

  @override
  ConsumerState<ExportScreen> createState() => _ExportScreenState();
}

class _ExportScreenState extends ConsumerState<ExportScreen> {
  final _log = AppLogger('Export');
  String? _busyAction;

  Future<File> _saveExport(String type) async {
    final api = ref.read(apiClientProvider);
    final lang = Localizations.localeOf(context).languageCode;
    final result = await api.downloadExport(widget.projectId, type, lang: lang);
    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/${result.filename}');
    await file.writeAsBytes(result.bytes, flush: true);
    _log.d('saved export', file.path);
    return file;
  }

  Future<void> _exportAndOpen(String type) async {
    final l10n = AppLocalizations.of(context)!;
    setState(() => _busyAction = type);
    try {
      final file = await _saveExport(type);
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
    } catch (e, st) {
      _log.e('export failed', e, st);
      if (mounted) {
        KammutToast.error(context, e is ApiException ? e.message : e.toString());
      }
    } finally {
      if (mounted) setState(() => _busyAction = null);
    }
  }

  Future<void> _shareViaWhatsApp() async {
    final l10n = AppLocalizations.of(context)!;
    setState(() => _busyAction = 'whatsapp');
    try {
      final file = await _saveExport('pdf');
      await SharePlus.instance.share(
        ShareParams(
          files: [XFile(file.path, mimeType: 'application/pdf', name: file.path.split('/').last)],
          text: l10n.whatsAppShareText,
          subject: l10n.boq,
        ),
      );
    } catch (e, st) {
      _log.e('whatsapp share failed', e, st);
      if (mounted) {
        KammutToast.error(context, e is ApiException ? e.message : e.toString());
      }
    } finally {
      if (mounted) setState(() => _busyAction = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final busy = _busyAction != null;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.export)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          KammutCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SectionHeader(
                  title: l10n.export,
                  subtitle: l10n.exportHint,
                ),
                const SizedBox(height: 16),
                _ExportButton(
                  icon: Icons.picture_as_pdf_rounded,
                  label: l10n.exportPdfRtl,
                  loading: _busyAction == 'pdf',
                  onPressed: busy ? null : () => _exportAndOpen('pdf'),
                ),
                const SizedBox(height: 10),
                _ExportButton(
                  icon: Icons.table_chart_rounded,
                  label: l10n.exportExcel,
                  loading: _busyAction == 'excel',
                  onPressed: busy ? null : () => _exportAndOpen('excel'),
                ),
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  onPressed: busy ? null : _shareViaWhatsApp,
                  icon: _busyAction == 'whatsapp'
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.share_rounded),
                  label: Text(l10n.sendWhatsapp),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ExportButton extends StatelessWidget {
  const _ExportButton({
    required this.icon,
    required this.label,
    required this.loading,
    required this.onPressed,
  });

  final IconData icon;
  final String label;
  final bool loading;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton.icon(
      onPressed: onPressed,
      icon: loading
          ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
          : Icon(icon),
      label: Text(label),
    );
  }
}
