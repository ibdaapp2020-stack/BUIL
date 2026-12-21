import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../providers/locale_provider.dart';
import '../../providers/providers.dart';
import '../../widgets/kammut_dialog.dart';

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final user = ref.watch(currentUserProvider);
    final locale = ref.watch(localeProvider);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.settings)),
      body: ListView(
        children: [
          ListTile(
            title: Text(user?['name']?.toString() ?? ''),
            subtitle: Text(user?['email']?.toString() ?? ''),
          ),
          ListTile(
            title: Text(l10n.language),
            subtitle: Text(locale.languageCode == 'he' ? l10n.languageHebrew : l10n.languageEnglish),
            trailing: DropdownButton<Locale>(
              value: locale,
              underline: const SizedBox.shrink(),
              items: [
                DropdownMenuItem(value: const Locale('he'), child: Text(l10n.languageHebrew)),
                DropdownMenuItem(value: const Locale('en'), child: Text(l10n.languageEnglish)),
              ],
              onChanged: (loc) {
                if (loc != null) ref.read(localeProvider.notifier).setLocale(loc);
              },
            ),
          ),
          ListTile(
            title: Text(l10n.subscription),
            subtitle: Text(l10n.subscriptionHint),
            onTap: () async {
              final api = ref.read(apiClientProvider);
              final data = await api.get('/subscriptions/me');
              if (context.mounted) {
                KammutDialog.alert(
                  context,
                  title: l10n.subscription,
                  message: data.toString(),
                  icon: '💳',
                );
              }
            },
          ),
          if (user?['role'] == 'admin')
            ListTile(
              title: Text(l10n.admin),
              onTap: () => Navigator.pushNamed(context, '/admin'),
            ),
          ListTile(
            title: Text(l10n.logout),
            onTap: () async {
              final api = ref.read(apiClientProvider);
              try {
                await api.post('/auth/logout', {});
              } catch (_) {}
              await api.clearToken();
              ref.read(authTokenProvider.notifier).state = null;
              ref.read(currentUserProvider.notifier).state = null;
              if (context.mounted) Navigator.pushReplacementNamed(context, '/');
            },
          ),
        ],
      ),
    );
  }
}
