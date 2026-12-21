import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../providers/providers.dart';

class AdminScreen extends ConsumerStatefulWidget {
  const AdminScreen({super.key});

  @override
  ConsumerState<AdminScreen> createState() => _AdminScreenState();
}

class _AdminScreenState extends ConsumerState<AdminScreen> {
  List<dynamic> _users = [];
  List<dynamic> _rules = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = ref.read(apiClientProvider);
    final users = await api.get('/admin/users');
    final rules = await api.get('/admin/engineering_rules');
    setState(() {
      _users = users['users'] as List? ?? [];
      _rules = rules['rules'] as List? ?? [];
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.admin)),
      body: ListView(
        children: [
          ListTile(title: Text(l10n.users, style: const TextStyle(fontWeight: FontWeight.bold))),
          ..._users.map((u) => ListTile(
                title: Text(u['email']?.toString() ?? ''),
                subtitle: Text('${u['name']} — ${u['role']}'),
              )),
          const Divider(),
          ListTile(
            title: Text(l10n.engineeringRules, style: const TextStyle(fontWeight: FontWeight.bold)),
          ),
          ..._rules.map((r) => ListTile(title: Text(r['code']?.toString() ?? ''))),
        ],
      ),
    );
  }
}
