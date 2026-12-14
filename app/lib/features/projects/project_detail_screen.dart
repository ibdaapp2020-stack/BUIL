import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../models/file_job_state.dart';
import '../../providers/providers.dart';
import '../../services/api_client.dart';
import '../../services/app_logger.dart';
import '../../theme/app_theme.dart';
import '../../utils/job_poller.dart';
import '../../widgets/kammut_card.dart';
import '../../widgets/kammut_dialog.dart';
import '../../widgets/kammut_toast.dart';
import '../../widgets/upload_progress_banner.dart';
import '../../widgets/upload_status_panel.dart';
import '../plan_viewer/plan_viewer_widget.dart';

class ProjectDetailScreen extends ConsumerStatefulWidget {
  const ProjectDetailScreen({super.key, required this.projectId});
  final String projectId;

  @override
  ConsumerState<ProjectDetailScreen> createState() => _ProjectDetailScreenState();
}

class _ProjectDetailScreenState extends ConsumerState<ProjectDetailScreen> {
  final _log = AppLogger('ProjectDetail');
  Map<String, dynamic>? _project;
  List<dynamic> _plans = [];
  List<FileJobState> _fileJobs = [];
  int _currentUploadIndex = 0;
  String? _planId;
  bool _loading = true;
  bool _uploading = false;
  String? _error;
  int _pipelineStep = 0;

  UploadSessionState get _session => UploadSessionState(
        jobs: _fileJobs,
        currentUploadIndex: _currentUploadIndex,
      );

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    _log.d('load', widget.projectId);
    setState(() {
      _loading = true;
      _error = null;
    });

    final api = ref.read(apiClientProvider);
    try {
      await api.init();
      final data = await api.get('/projects/${widget.projectId}');
      if (mounted) {
        setState(() {
          _project = data['project'] as Map<String, dynamic>?;
          _plans = data['plans'] as List? ?? [];
          if (_plans.isNotEmpty) _planId = _plans.first['id']?.toString();
          _loading = false;
        });
      }
      _log.d('load ok', 'plans=${_plans.length}');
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

    try {
      final api = ref.read(apiClientProvider);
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
    _log.d('pick files');

    final result = await FilePicker.pickFiles(
      type: FileType.custom,
      allowedExtensions: const ['pdf', 'png', 'jpg', 'jpeg', 'dwg'],
    );
    if (result.isEmpty) return;

    final picked = result.where((f) => f.path != null).toList();
    if (picked.isEmpty) return;

    if (picked.length > ApiClient.maxUploadFiles) {
      if (mounted) {
        KammutToast.info(context, l10n.maxFilesWarning(ApiClient.maxUploadFiles));
      }
    }

    final batch = picked.take(ApiClient.maxUploadFiles).toList();
    final jobs = batch.map((f) => FileJobState(fileName: f.name, phase: FileJobPhase.picking)).toList();

    setState(() {
      _fileJobs = jobs;
      _currentUploadIndex = 0;
      _uploading = true;
      _pipelineStep = 0;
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
              _fileJobs[index - 1].uploadIndex = index;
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
            _fileJobs[index - 1].uploadIndex = index;
          });
        },
      );

      if (mounted) setState(() => _pipelineStep = 1);
      await _pollAllJobs();
      if (mounted && _fileJobs.any((j) => j.phase == FileJobPhase.failed)) {
        final err = _fileJobs.map((j) => j.error).whereType<String>();
        KammutToast.error(context, err.isEmpty ? l10n.analysisFailed : err.first);
      }
    } catch (e, st) {
      _log.e('upload failed', e, st);
      final msg = e is ApiException ? e.message : e.toString();
      for (final j in _fileJobs) {
        if (!j.isTerminal) {
          j.phase = FileJobPhase.failed;
          j.error = msg;
        }
      }
      if (mounted) {
        setState(() {});
        KammutToast.error(context, msg);
      }
    } finally {
      if (mounted) setState(() => _uploading = false);
      await _load();
    }
  }

  Future<void> _pollAllJobs() async {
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
        if (mounted) {
          setState(() {
            _pipelineStep = _fileJobs.any((j) => j.phase == FileJobPhase.processing) ? 2 : 1;
          });
        }
      },
      onPeriodicRefresh: _load,
    );
    if (mounted) setState(() => _pipelineStep = 3);
  }

  Future<void> _runCalc() async {
    final l10n = AppLocalizations.of(context)!;
    final api = ref.read(apiClientProvider);
    try {
      setState(() => _pipelineStep = 3);
      final data = await api.post('/projects/${widget.projectId}/calc/run', {});
      final jobId = data['jobId']?.toString();
      if (jobId == null || jobId.isEmpty) {
        throw ApiException(l10n.queueDidNotStart);
      }
      _fileJobs = [
        FileJobState(fileName: l10n.runCalculations, jobId: jobId, phase: FileJobPhase.queued),
      ];
      setState(() {});
      await _pollAllJobs();
      if (_fileJobs.any((j) => j.phase == FileJobPhase.failed)) {
        final err = _fileJobs.map((j) => j.error).whereType<String>();
        throw ApiException(err.isEmpty ? l10n.calcFailed : err.first);
      }
    } catch (e, st) {
      _log.e('calc failed', e, st);
      if (mounted) {
        KammutToast.error(context, e is ApiException ? e.message : e.toString());
      }
    }
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final title = _project?['title']?.toString() ?? l10n.project;

    return Scaffold(
      appBar: AppBar(
        title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
        actions: [
          IconButton(
            icon: const Icon(Icons.drive_file_rename_outline_rounded),
            tooltip: l10n.renameProject,
            onPressed: _project == null ? null : _renameProject,
          ),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loading ? null : _load),
        ],
      ),
      body: Stack(
        children: [
          _buildBody(l10n),
          if (_uploading)
            ModalBarrier(
              dismissible: false,
              color: AppTheme.background.withValues(alpha: 0.55),
            ),
        ],
      ),
    );
  }

  Widget _buildBody(AppLocalizations l10n) {
    if (_loading && _project == null) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null && _project == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, size: 48, color: AppTheme.error),
              const SizedBox(height: 16),
              Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: AppTheme.error)),
              const SizedBox(height: 16),
              FilledButton(onPressed: _load, child: Text(l10n.tryAgain)),
            ],
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (_fileJobs.isNotEmpty) ...[
            UploadProgressBanner(session: _session, l10n: l10n),
            const SizedBox(height: 12),
          ],
          PipelineStepper(currentStep: _pipelineStep, l10n: l10n),
          const SizedBox(height: 16),
          KammutCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SectionHeader(
                  title: l10n.uploadPlans,
                  subtitle: l10n.uploadPlansHint(ApiClient.maxUploadFiles),
                ),
                const SizedBox(height: 16),
                _UploadDropZone(
                  uploading: _uploading,
                  planCount: _plans.length,
                  l10n: l10n,
                  onTap: _uploading ? null : _pickAndUpload,
                ),
              ],
            ),
          ),
          if (_fileJobs.isNotEmpty) ...[
            const SizedBox(height: 16),
            UploadStatusPanel(jobs: _fileJobs, l10n: l10n),
          ],
          const SizedBox(height: 16),
          KammutCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SectionHeader(title: l10n.actions),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    FilledButton.icon(
                      onPressed: _uploading ? null : _pickAndUpload,
                      icon: const Icon(Icons.upload_file_rounded, size: 20),
                      label: Text(l10n.uploadPlan),
                    ),
                    FilledButton.icon(
                      onPressed: _plans.isEmpty || _uploading ? null : _runCalc,
                      icon: const Icon(Icons.calculate_rounded, size: 20),
                      label: Text(l10n.runCalculations),
                    ),
                    OutlinedButton.icon(
                      onPressed: () => Navigator.pushNamed(context, '/project/${widget.projectId}/boq'),
                      icon: const Icon(Icons.table_chart_outlined, size: 20),
                      label: Text(l10n.boq),
                    ),
                    OutlinedButton.icon(
                      onPressed: () => Navigator.pushNamed(context, '/project/${widget.projectId}/export'),
                      icon: const Icon(Icons.ios_share_rounded, size: 20),
                      label: Text(l10n.export),
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (_plans.isNotEmpty) ...[
            const SizedBox(height: 16),
            KammutCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SectionHeader(title: l10n.plansSection, subtitle: l10n.plansCount(_plans.length)),
                  const SizedBox(height: 8),
                  ..._plans.map((p) {
                    final id = p['id']?.toString();
                    final selected = id == _planId;
                    return ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: Icon(Icons.map_outlined, color: selected ? AppTheme.accentBright : AppTheme.textMuted),
                      title: Text(
                        l10n.planLabel(id ?? ''),
                        style: TextStyle(fontWeight: selected ? FontWeight.w700 : FontWeight.normal),
                      ),
                      trailing: selected ? const Icon(Icons.check_circle, color: AppTheme.success, size: 20) : null,
                      onTap: () => setState(() => _planId = id),
                    );
                  }),
                ],
              ),
            ),
          ],
          if (_planId != null) ...[
            const SizedBox(height: 16),
            PlanViewerWidget(projectId: widget.projectId, planId: _planId!),
          ],
        ],
      ),
    );
  }
}

class _UploadDropZone extends StatelessWidget {
  const _UploadDropZone({
    required this.uploading,
    required this.planCount,
    required this.l10n,
    required this.onTap,
  });

  final bool uploading;
  final int planCount;
  final AppLocalizations l10n;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppTheme.surfaceElevated,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppTheme.accent.withValues(alpha: 0.45), width: 1.5),
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [AppTheme.accent.withValues(alpha: 0.08), AppTheme.surfaceElevated],
            ),
          ),
          child: Column(
            children: [
              Icon(
                uploading ? Icons.cloud_upload_rounded : Icons.add_photo_alternate_outlined,
                size: 40,
                color: AppTheme.accent,
              ),
              const SizedBox(height: 12),
              Text(
                uploading ? l10n.phaseUploading : l10n.tapToSelectFiles,
                style: Theme.of(context).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 6),
              Text(l10n.supportedFormats, style: Theme.of(context).textTheme.bodySmall, textAlign: TextAlign.center),
              if (uploading) ...[
                const SizedBox(height: 14),
                const LinearProgressIndicator(minHeight: 6),
              ],
              if (planCount > 0) ...[
                const SizedBox(height: 8),
                Text(
                  l10n.plansCount(planCount),
                  style: const TextStyle(fontSize: 12, color: AppTheme.success, fontWeight: FontWeight.w600),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
