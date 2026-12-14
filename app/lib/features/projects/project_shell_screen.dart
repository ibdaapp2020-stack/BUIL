import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../models/file_job_state.dart';
import '../../providers/locale_provider.dart';
import '../../providers/providers.dart';
import '../../services/api_client.dart';
import '../../services/app_logger.dart';
import '../../theme/app_theme.dart';
import '../../utils/job_error_messages.dart';
import '../../utils/job_poller.dart';
import '../../widgets/kammut_app_header.dart';
import '../../widgets/kammut_dialog.dart';
import '../../widgets/kammut_toast.dart';
import '../../widgets/kammut_tab_bar.dart';
import 'tabs/ai_analysis_tab.dart';
import 'tabs/boq_tab.dart';
import 'tabs/export_tab.dart';
import 'tabs/plan_tab.dart';

class ProjectShellScreen extends ConsumerStatefulWidget {
  const ProjectShellScreen({super.key, required this.projectId, this.initialTab = 0});
  final String projectId;
  final int initialTab;

  @override
  ConsumerState<ProjectShellScreen> createState() => _ProjectShellScreenState();
}

class _ProjectShellScreenState extends ConsumerState<ProjectShellScreen> {
  final _log = AppLogger('ProjectShell');
  Map<String, dynamic>? _project;
  List<dynamic> _plans = [];
  List<dynamic> _rooms = [];
  List<dynamic> _boqItems = [];
  List<dynamic> _boqBreakdown = [];
  int _boqRoomCount = 0;
  List<FileJobState> _fileJobs = [];
  int _currentUploadIndex = 0;
  String? _planId;
  int _tab = 0;
  bool _loading = true;
  bool _uploading = false;
  bool _calcRunning = false;
  bool _boqLoading = false;
  String? _error;
  String? _pipelineError;

  UploadSessionState get _session =>
      UploadSessionState(jobs: _fileJobs, currentUploadIndex: _currentUploadIndex);

  @override
  void initState() {
    super.initState();
    _tab = widget.initialTab;
    _load();
  }

  /// [quiet] = refresh without replacing the whole screen with a spinner.
  Future<void> _load({bool quiet = false}) async {
    if (!quiet) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    final api = ref.read(apiClientProvider);
    try {
      await api.init();
      final data = await api.get('/projects/${widget.projectId}');
      if (!mounted) return;
      setState(() {
        _project = data['project'] as Map<String, dynamic>?;
        _plans = data['plans'] as List? ?? [];
        _planId = _latestPlanId(_plans);
        _loading = false;
        _error = null;
      });
      if (_planId != null) await _loadRooms();
      await _loadBoq();
    } catch (e, st) {
      _log.e('load failed', e, st);
      if (mounted) {
        final msg = e is ApiException ? e.message : e.toString();
        setState(() {
          _error = msg;
          _loading = false;
        });
        if (quiet) KammutToast.error(context, msg);
      }
    }
  }

  String? _latestPlanId(List<dynamic> plans) {
    if (plans.isEmpty) return null;
    dynamic latest = plans.first;
    for (final p in plans) {
      final ta = DateTime.tryParse(p['createdAt']?.toString() ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0);
      final tb = DateTime.tryParse(latest['createdAt']?.toString() ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0);
      if (ta.isAfter(tb)) latest = p;
    }
    return latest['id']?.toString();
  }

  Future<void> _loadRooms() async {
    if (_planId == null) return;
    final api = ref.read(apiClientProvider);
    try {
      final data = await api.get('/projects/${widget.projectId}/plan/$_planId/rooms');
      if (mounted) setState(() => _rooms = data['rooms'] as List? ?? []);
    } catch (e) {
      _log.e('load rooms failed', e);
    }
  }

  Future<void> _loadBoq() async {
    setState(() => _boqLoading = true);
    final api = ref.read(apiClientProvider);
    final lang = ref.read(localeProvider).languageCode;
    try {
      final data = await api.get('/projects/${widget.projectId}/boq', query: {'lang': lang});
      if (mounted) {
        setState(() {
          _boqItems = data['boq'] as List? ?? [];
          _boqBreakdown = data['breakdown'] as List? ?? [];
          _boqRoomCount = (data['roomCount'] as num?)?.toInt() ?? 0;
        });
      }
    } catch (e) {
      _log.e('load boq failed', e);
      if (mounted) {
        KammutToast.error(context, e is ApiException ? e.message : e.toString());
      }
    } finally {
      if (mounted) setState(() => _boqLoading = false);
    }
  }

  Future<void> _renameProject() async {
    final l10n = AppLocalizations.of(context)!;
    final current = _project?['title']?.toString() ?? '';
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
    final api = ref.read(apiClientProvider);
    try {
      final data = await api.updateProject(widget.projectId, title: newTitle);
      if (mounted) {
        setState(() => _project = data['project'] as Map<String, dynamic>?);
        KammutToast.success(context, l10n.projectRenamed);
      }
    } catch (e) {
      if (mounted) {
        KammutToast.error(context, e is ApiException ? e.message : e.toString());
      }
    }
  }

  Future<void> _pickAndUpload() async {
    final l10n = AppLocalizations.of(context)!;
    final picked = await FilePicker.pickFiles(
      type: FileType.custom,
      allowedExtensions: const ['pdf', 'png', 'jpg', 'jpeg', 'dwg'],
    );
    if (picked.isEmpty) return;

    final batch = picked.where((f) => f.path != null).take(ApiClient.maxUploadFiles).toList();
    if (batch.isEmpty) return;

    setState(() {
      _fileJobs = batch.map((f) => FileJobState(fileName: f.name, phase: FileJobPhase.picking)).toList();
      _uploading = true;
      _pipelineError = null;
      _tab = 1;
    });

    final api = ref.read(apiClientProvider);
    try {
      await api.uploadFilesSequential(
        widget.projectId,
        batch.map((f) => (path: f.path!, name: f.name)).toList(),
        onFileStart: (index, total) {
          if (!mounted) return;
          setState(() {
            _currentUploadIndex = index;
            if (index - 1 < _fileJobs.length) {
              _fileJobs[index - 1].phase = FileJobPhase.uploading;
            }
          });
        },
        onFileDone: (index, total, result) {
          if (!mounted || index - 1 >= _fileJobs.length) return;
          final jobId = result['jobId']?.toString();
          setState(() {
            if (jobId == null || jobId.isEmpty) {
              _fileJobs[index - 1].phase = FileJobPhase.failed;
              _fileJobs[index - 1].error = l10n.queueDidNotStart;
            } else {
              _fileJobs[index - 1].jobId = jobId;
              _fileJobs[index - 1].phase = FileJobPhase.queued;
            }
          });
        },
      );
      await _pollJobs();
      if (!mounted) return;
      _notifyPipelineResult(l10n);
    } catch (e) {
      final msg = e is ApiException ? e.message : e.toString();
      for (final j in _fileJobs) {
        if (!j.isTerminal) {
          j.phase = FileJobPhase.failed;
          j.error = msg;
        }
      }
      if (mounted) {
        setState(() => _pipelineError = msg);
        KammutToast.error(context, msg);
      }
    } finally {
      if (mounted) setState(() => _uploading = false);
      await _load(quiet: true);
    }
  }

  void _notifyPipelineResult(AppLocalizations l10n) {
    final failed = _fileJobs.where((j) => j.phase == FileJobPhase.failed).length;
    final total = _fileJobs.length;
    if (total == 0) return;
    if (failed == 0) {
      setState(() => _pipelineError = null);
      KammutToast.success(context, l10n.analysisComplete);
    } else if (failed == total) {
      final errors = _fileJobs.map((j) => j.error).whereType<String>();
      final raw = errors.isEmpty ? l10n.analysisFailed : errors.first;
      final msg = humanizeJobError(raw, l10n);
      setState(() => _pipelineError = raw);
      KammutToast.error(context, msg);
    } else {
      final msg = l10n.analysisCompleteWithFailures(failed, total);
      setState(() => _pipelineError = msg);
      KammutToast.error(context, msg);
    }
  }

  Future<void> _retryJob(FileJobState job) async {
    final jobId = job.jobId;
    if (jobId == null || jobId.isEmpty) {
      await _pickAndUpload();
      return;
    }

    final l10n = AppLocalizations.of(context)!;
    final api = ref.read(apiClientProvider);

    setState(() {
      job.phase = FileJobPhase.queued;
      job.progress = 0;
      job.error = null;
      _pipelineError = null;
      _uploading = true;
      _tab = 1;
    });
    KammutToast.info(context, l10n.retryingFile);

    try {
      await api.retryVisionJob(widget.projectId, jobId);
      await JobPoller.poll(
        jobs: [job],
        fetchBatch: api.getJobs,
        fetchOne: api.getJob,
        analysisTimedOutMsg: l10n.analysisTimedOut,
        queueDidNotStartMsg: l10n.queueDidNotStart,
        analysisFailedMsg: l10n.analysisFailed,
        onUpdate: () {
          if (mounted) setState(() {});
        },
        onPeriodicRefresh: () => _load(quiet: true),
      );
      if (!mounted) return;
      _notifyPipelineResult(l10n);
    } catch (e) {
      final msg = e is ApiException ? e.message : e.toString();
      if (mounted) {
        setState(() {
          job.phase = FileJobPhase.failed;
          job.error = msg;
          _pipelineError = msg;
        });
        KammutToast.error(context, humanizeJobError(msg, l10n));
      }
    } finally {
      if (mounted) setState(() => _uploading = false);
      await _load(quiet: true);
    }
  }

  Future<void> _pollJobs() async {
    final api = ref.read(apiClientProvider);
    final l10n = AppLocalizations.of(context)!;

    await JobPoller.poll(
      jobs: _fileJobs,
      fetchBatch: api.getJobs,
      fetchOne: api.getJob,
      analysisTimedOutMsg: l10n.analysisTimedOut,
      queueDidNotStartMsg: l10n.queueDidNotStart,
      analysisFailedMsg: l10n.analysisFailed,
      onUpdate: () {
        if (mounted) setState(() {});
      },
      onPeriodicRefresh: () => _load(quiet: true),
    );
  }

  Future<void> _runCalc() async {
    final l10n = AppLocalizations.of(context)!;
    setState(() {
      _calcRunning = true;
      _pipelineError = null;
    });
    final api = ref.read(apiClientProvider);
    try {
      final data = await api.post('/projects/${widget.projectId}/calc/run', {});
      final jobId = data['jobId']?.toString();
      if (jobId == null || jobId.isEmpty) {
        throw ApiException(l10n.queueDidNotStart);
      }

      var finished = false;
      String? status;
      String? err;
      // Calc across many rooms/floors — allow up to ~15 minutes
      for (var i = 0; i < 450; i++) {
        try {
          final st = await api.getJob(jobId);
          status = st['status']?.toString();
          err = st['error']?.toString();
          if (status == 'done' || status == 'failed') {
            finished = true;
            break;
          }
        } catch (e) {
          if (i > 420) rethrow;
        }
        await Future.delayed(const Duration(seconds: 2));
      }

      if (!finished) {
        throw ApiException(l10n.calcTimedOut);
      }
      if (status == 'failed') {
        throw ApiException(err?.isNotEmpty == true ? err! : l10n.calcFailed);
      }

      await _loadBoq();
      if (mounted) {
        setState(() => _tab = 2);
        KammutToast.success(context, l10n.calcComplete);
      }
    } catch (e) {
      final msg = e is ApiException ? e.message : e.toString();
      _log.e('calc failed', e);
      if (mounted) {
        setState(() => _pipelineError = msg);
        KammutToast.error(context, msg);
      }
    } finally {
      if (mounted) setState(() => _calcRunning = false);
    }
  }

  Future<void> _onRenameRoom(String roomId, String currentName) async {
    if (_planId == null) return;
    final l10n = AppLocalizations.of(context)!;
    final newName = await KammutDialog.prompt(
      context,
      title: l10n.roomName,
      initialValue: currentName,
      label: l10n.roomName,
      hint: l10n.roomRenameHint,
      confirmLabel: l10n.save,
      cancelLabel: l10n.cancel,
      icon: '🏠',
    );
    if (newName == null || newName.isEmpty || newName == currentName) return;
    final api = ref.read(apiClientProvider);
    try {
      await api.updateRoom(widget.projectId, _planId!, roomId, name: newName);
      await _loadRooms();
    } catch (e) {
      if (mounted) {
        KammutToast.error(context, e is ApiException ? e.message : e.toString());
      }
    }
  }

  Future<void> _showProjectMenu() async {
    final l10n = AppLocalizations.of(context)!;
    final action = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: AppTheme.card,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 12, 8, 8),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 36,
                height: 4,
                margin: const EdgeInsets.only(bottom: 12),
                decoration: BoxDecoration(
                  color: AppTheme.cardBorder,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              ListTile(
                leading: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: AppTheme.accent.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(Icons.drive_file_rename_outline_rounded,
                      color: AppTheme.accentBright, size: 20),
                ),
                title: Text(l10n.renameProject),
                onTap: () => Navigator.pop(ctx, 'rename'),
              ),
              const Divider(height: 1, color: AppTheme.cardBorder),
              ListTile(
                leading: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: AppTheme.error.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(Icons.delete_outline_rounded, color: AppTheme.error, size: 20),
                ),
                title: Text(l10n.deleteProject, style: const TextStyle(color: AppTheme.error)),
                onTap: () => Navigator.pop(ctx, 'delete'),
              ),
            ],
          ),
        ),
      ),
    );
    if (!mounted || action == null) return;
    if (action == 'rename') await _renameProject();
    if (action == 'delete') await _deleteProject();
  }

  Future<void> _deleteProject() async {
    if (_project == null) return;
    final l10n = AppLocalizations.of(context)!;
    final title = _project?['title']?.toString() ?? l10n.project;

    final confirmed = await KammutDialog.confirm(
      context,
      title: l10n.deleteProject,
      message: l10n.deleteProjectConfirm(title),
      confirmLabel: l10n.deleteProject,
      cancelLabel: l10n.cancel,
      destructive: true,
      icon: '🗑️',
    );
    if (confirmed != true) return;

    final api = ref.read(apiClientProvider);
    try {
      await api.deleteProject(widget.projectId);
      if (!mounted) return;
      KammutToast.success(context, l10n.projectDeleted);
      Navigator.of(context).pop();
    } catch (e) {
      if (mounted) {
        KammutToast.error(context, e is ApiException ? e.message : e.toString());
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<Locale>(localeProvider, (prev, next) {
      if (prev?.languageCode != next.languageCode) {
        _loadBoq();
      }
    });

    final l10n = AppLocalizations.of(context)!;

    if (_loading && _project == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    if (_error != null && _project == null) {
      return Scaffold(
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.error_outline_rounded, color: AppTheme.error, size: 40),
                  const SizedBox(height: 12),
                  Text(
                    _error!,
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: AppTheme.error, fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 16),
                  FilledButton.icon(
                    onPressed: () => _load(),
                    icon: const Icon(Icons.refresh_rounded),
                    label: Text(l10n.tryAgain),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    final tabs = [
      KammutTabItem(label: l10n.tabPlan, icon: '🗺️'),
      KammutTabItem(label: l10n.tabAi, icon: '🤖'),
      KammutTabItem(label: l10n.tabBoq, icon: '📋'),
      KammutTabItem(label: l10n.tabExport, icon: '📤'),
    ];

    return Scaffold(
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            KammutAppHeader(
              showBack: true,
              subtitle: _project?['title']?.toString(),
              meta: _project?['address']?.toString(),
              trailing: IconButton(
                icon: const Icon(Icons.more_horiz_rounded, size: 22, color: AppTheme.textSecondary),
                onPressed: _showProjectMenu,
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
                visualDensity: VisualDensity.compact,
              ),
            ),
            KammutTabBar(tabs: tabs, index: _tab, onChanged: (i) => setState(() => _tab = i)),
            Expanded(
              child: IndexedStack(
                index: _tab,
                children: [
                  PlanTab(
                    projectId: widget.projectId,
                    planId: _planId,
                    rooms: _rooms,
                    loading: _loading,
                    uploading: _uploading,
                    fileJobs: _fileJobs,
                    session: _session,
                    onUpload: _pickAndUpload,
                    onRenameRoom: _onRenameRoom,
                    onRetryJob: _retryJob,
                  ),
                  AiAnalysisTab(
                    fileJobs: _fileJobs,
                    planCount: _plans.length,
                    onRunCalc: _runCalc,
                    calcRunning: _calcRunning,
                    pipelineError: _pipelineError,
                    onRetryUpload: _pickAndUpload,
                    onRetryJob: _retryJob,
                  ),
                  BoqTab(
                    items: _boqItems,
                    breakdown: _boqBreakdown,
                    roomCount: _boqRoomCount,
                    loading: _boqLoading,
                    onRefresh: _loadBoq,
                  ),
                  ExportTab(projectId: widget.projectId, boqItems: _boqItems),
                ],
              ),
            ),
          ],
        ),
      ),
      floatingActionButton: _tab == 0 && !_uploading
          ? FloatingActionButton.extended(
              onPressed: _pickAndUpload,
              icon: const Icon(Icons.upload_file_rounded),
              label: Text(l10n.uploadPlan),
            )
          : null,
    );
  }
}
