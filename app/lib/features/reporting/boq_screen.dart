import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../providers/locale_provider.dart';
import '../../providers/providers.dart';
import '../../utils/boq_helpers.dart';

class BoqScreen extends ConsumerStatefulWidget {
  const BoqScreen({super.key, required this.projectId});
  final String projectId;

  @override
  ConsumerState<BoqScreen> createState() => _BoqScreenState();
}

class _BoqScreenState extends ConsumerState<BoqScreen> {
  List<dynamic> _items = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = ref.read(apiClientProvider);
    final lang = ref.read(localeProvider).languageCode;
    final data = await api.get('/projects/${widget.projectId}/boq', query: {'lang': lang});
    if (!mounted) return;
    setState(() => _items = data['boq'] as List? ?? []);
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<Locale>(localeProvider, (prev, next) {
      if (prev?.languageCode != next.languageCode) _load();
    });
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.boq)),
      body: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: DataTable(
          columns: [
            DataColumn(label: Text(l10n.colNo)),
            DataColumn(label: Text(l10n.colDescription)),
            DataColumn(label: Text(l10n.colUnit)),
            DataColumn(label: Text(l10n.colQuantity)),
            DataColumn(label: Text(l10n.colPrice)),
            DataColumn(label: Text(l10n.colTotal)),
          ],
          rows: _items.map((item) {
            final m = item as Map<String, dynamic>;
            return DataRow(cells: [
              DataCell(Text('${m['itemNo']}')),
              DataCell(Text(boqLineDescription(m))),
              DataCell(Text(m['unit']?.toString() ?? '')),
              DataCell(Text('${m['quantity']}')),
              DataCell(Text('${m['unitPrice'] ?? ''}')),
              DataCell(Text('${m['total'] ?? ''}')),
            ]);
          }).toList(),
        ),
      ),
    );
  }
}
