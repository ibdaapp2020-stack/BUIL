import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import 'features/auth/login_screen.dart';
import 'features/projects/project_list_screen.dart';
import 'features/projects/project_shell_screen.dart';
import 'features/settings/settings_screen.dart';
import 'features/admin/admin_screen.dart';
import 'providers/locale_provider.dart';
import 'theme/app_theme.dart';
import 'widgets/kammut_toast.dart';
import 'widgets/locale_direction.dart';

class KammutApp extends ConsumerWidget {
  const KammutApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final locale = ref.watch(localeProvider);

    return MaterialApp(
      title: 'Kammut AI',
      debugShowCheckedModeBanner: false,
      locale: locale,
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: AppTheme.dark(),
      darkTheme: AppTheme.dark(),
      themeMode: ThemeMode.dark,
      builder: (context, child) {
        return KammutToastHost(
          child: LocaleDirection(locale: locale, child: child ?? const SizedBox.shrink()),
        );
      },
      initialRoute: '/',
      routes: {
        '/': (_) => const LoginScreen(),
        '/projects': (_) => const ProjectListScreen(),
        '/settings': (_) => const SettingsScreen(),
        '/admin': (_) => const AdminScreen(),
      },
      onGenerateRoute: (settings) {
        if (settings.name?.startsWith('/project/') == true) {
          final parts = settings.name!.split('/');
          final projectId = parts[2];
          if (parts.length >= 4 && parts[3] == 'boq') {
            return MaterialPageRoute(builder: (_) => ProjectShellScreen(projectId: projectId, initialTab: 2));
          }
          if (parts.length >= 4 && parts[3] == 'export') {
            return MaterialPageRoute(builder: (_) => ProjectShellScreen(projectId: projectId, initialTab: 3));
          }
          return MaterialPageRoute(builder: (_) => ProjectShellScreen(projectId: projectId));
        }
        return null;
      },
    );
  }
}
