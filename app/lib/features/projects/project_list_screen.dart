import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../providers/locale_provider.dart';
import '../../providers/providers.dart';
import '../../services/api_client.dart';
import '../../services/app_logger.dart';
import '../../theme/app_theme.dart';
import '../../widgets/kammut_app_header.dart';
import '../../widgets/kammut_dialog.dart';
import '../../widgets/kammut_toast.dart';
import 'project_shell_screen.dart';

class ProjectListScreen extends ConsumerStatefulWidget {
  const ProjectListScreen({super.key});

  @override
  ConsumerState<ProjectListScreen> createState() => _ProjectListScreenState();
}

class _ProjectListScreenState extends ConsumerState<ProjectListScreen> {
  final _log = AppLogger('Projects');
  List<dynamic> _projects = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = ref.read(apiClientProvider);
    try {
      await api.init();
      final data = await api.get('/projects');
      if (mounted) {
        setState(() {
          _projects = data['projects'] as List? ?? [];
          _loading = false;
        });
      }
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

  Future<void> _createProject() async {
    final api = ref.read(apiClientProvider);
    final lang = ref.read(localeProvider).languageCode;
    final l10n = AppLocalizations.of(context)!;
    try {
      final data = await api.post('/projects', {'title': l10n.newProject, 'language': lang});
      final project = data['project'] as Map<String, dynamic>?;
      await _load();
      if (project != null && mounted) {
        KammutToast.success(context, l10n.newProject);
        Navigator.pushNamed(context, '/project/${project['id']}');
      }
    } catch (e) {
      if (mounted) {
        KammutToast.error(context, e is ApiException ? e.message : e.toString());
      }
    }
  }

  Future<void> _renameProject(Map<String, dynamic> project) async {
    final l10n = AppLocalizations.of(context)!;
    final id = project['id']?.toString();
    if (id == null) return;
    final current = project['title']?.toString() ?? '';
    final newTitle = await KammutDialog.prompt(
      context,
      title: l10n.renameProject,
      initialValue: current,
      label: l10n.projectName,
      confirmLabel: l10n.save,
      cancelLabel: l10n.cancel,
      icon: '✏️',
    );
    if (newTitle == null || newTitle.isEmpty || newTitle == current) return;
    try {
      final api = ref.read(apiClientProvider);
      await api.updateProject(id, title: newTitle);
      await _load();
    } catch (e) {
      if (mounted) KammutToast.error(context, e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            KammutAppHeader(
              compact: true,
              trailing: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    icon: const Icon(Icons.refresh_rounded, size: 20),
                    onPressed: _load,
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
                    visualDensity: VisualDensity.compact,
                  ),
                  IconButton(
                    icon: const Icon(Icons.settings_outlined, size: 20),
                    onPressed: () => Navigator.pushNamed(context, '/settings'),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
            ),
            Expanded(child: _buildBody(l10n)),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _createProject,
        icon: const Icon(Icons.add),
        label: Text(l10n.newProject),
      ),
    );
  }

  Widget _buildBody(AppLocalizations l10n) {
    if (_loading) return const Center(child: CircularProgressIndicator());

    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.cloud_off_rounded, color: AppTheme.error, size: 40),
              const SizedBox(height: 12),
              Text(
                _error!,
                textAlign: TextAlign.center,
                style: const TextStyle(color: AppTheme.error, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: _load,
                icon: const Icon(Icons.refresh_rounded),
                label: Text(l10n.tryAgain),
              ),
            ],
          ),
        ),
      );
    }

    if (_projects.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Text('📁', style: TextStyle(fontSize: 56)),
              const SizedBox(height: 16),
              Text(l10n.noProjectsYet, style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              Text(l10n.createFirstProjectHint, textAlign: TextAlign.center),
              const SizedBox(height: 24),
              FilledButton.icon(
                onPressed: _createProject,
                icon: const Icon(Icons.add),
                label: Text(l10n.createFirstProject),
              ),
            ],
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _projects.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) {
          final p = _projects[i] as Map<String, dynamic>;
          final title = p['title']?.toString() ?? '';
          final address = p['address']?.toString();
          return Material(
            color: AppTheme.card,
            borderRadius: BorderRadius.circular(14),
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => ProjectShellScreen(projectId: p['id'].toString())),
              ),
              onLongPress: () => _renameProject(p),
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppTheme.cardBorder),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: AppTheme.accent.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Center(child: Text('📂', style: TextStyle(fontSize: 22))),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                          if (address != null && address.isNotEmpty)
                            Text(address, style: Theme.of(context).textTheme.bodySmall),
                        ],
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.edit_outlined, size: 20, color: AppTheme.textMuted),
                      onPressed: () => _renameProject(p),
                      tooltip: l10n.renameProject,
                    ),
                    const Icon(Icons.chevron_left_rounded, color: AppTheme.textMuted),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
