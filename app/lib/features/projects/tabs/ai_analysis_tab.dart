import 'package:flutter/material.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../../models/file_job_state.dart';
import '../../../theme/app_theme.dart';
import '../../../utils/job_error_messages.dart';
import '../../../widgets/kammut_toast.dart';

class AiAnalysisTab extends StatelessWidget {
  const AiAnalysisTab({
    super.key,
    required this.fileJobs,
    required this.planCount,
    required this.onRunCalc,
    required this.calcRunning,
    this.pipelineError,
    this.onRetryUpload,
    this.onRetryJob,
  });

  final List<FileJobState> fileJobs;
  final int planCount;
  final VoidCallback onRunCalc;
  final bool calcRunning;
  final String? pipelineError;
  final VoidCallback? onRetryUpload;
  final void Function(FileJobState job)? onRetryJob;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final steps = [
      (l10n.aiStepScan, '🔍'),
      (l10n.aiStepScale, '📏'),
      (l10n.aiStepWalls, '🧱'),
      (l10n.aiStepRooms, '🏠'),
      (l10n.aiStepBeams, '⚙️'),
      (l10n.aiStepBoq, '🧮'),
    ];

    final failedJobs = fileJobs.where((j) => j.phase == FileJobPhase.failed).toList();
    final hasFailedJobs = failedJobs.isNotEmpty;
    final allTerminal = fileJobs.isNotEmpty && fileJobs.every((j) => j.isTerminal);
    final pipelineFailed = pipelineError != null || (allTerminal && hasFailedJobs);
    final activeStep = _activeStep(fileJobs, planCount, calcRunning, pipelineFailed);
    final sessionActive = fileJobs.any((j) => !j.isTerminal) || calcRunning;
    final friendlyPipelineError =
        pipelineError != null ? humanizeJobError(pipelineError, l10n) : null;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (friendlyPipelineError != null) ...[
          KammutInlineAlert(message: friendlyPipelineError),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (onRetryUpload != null)
                OutlinedButton.icon(
                  onPressed: sessionActive ? null : onRetryUpload,
                  icon: const Icon(Icons.upload_file_rounded, size: 18),
                  label: Text(l10n.tryAgain),
                ),
              if (hasFailedJobs && onRetryJob != null)
                FilledButton.tonalIcon(
                  onPressed: sessionActive
                      ? null
                      : () {
                          final first = failedJobs.where((j) => j.jobId != null).firstOrNull;
                          if (first != null) onRetryJob!(first);
                        },
                  icon: const Icon(Icons.refresh_rounded, size: 18),
                  label: Text(l10n.retryFile),
                ),
            ],
          ),
          const SizedBox(height: 16),
        ],
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppTheme.card,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: pipelineFailed
                  ? AppTheme.error.withValues(alpha: 0.45)
                  : AppTheme.cardBorder,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  if (fileJobs.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: (pipelineFailed ? AppTheme.error : AppTheme.accent)
                            .withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        hasFailedJobs
                            ? l10n.uploadPartialFail(
                                fileJobs.where((j) => j.phase == FileJobPhase.done).length,
                                failedJobs.length,
                              )
                            : l10n.filesBadge(fileJobs.length),
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: pipelineFailed ? AppTheme.error : AppTheme.accentBright,
                        ),
                      ),
                    ),
                  const Spacer(),
                ],
              ),
              if (fileJobs.isNotEmpty) ...[
                const SizedBox(height: 10),
                SizedBox(
                  height: 40,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: fileJobs.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 8),
                    itemBuilder: (_, i) {
                      final job = fileJobs[i];
                      final failed = job.phase == FileJobPhase.failed;
                      final done = job.phase == FileJobPhase.done;
                      return InputChip(
                        avatar: Icon(
                          failed
                              ? Icons.error_outline_rounded
                              : done
                                  ? Icons.check_circle_rounded
                                  : Icons.sync_rounded,
                          size: 16,
                          color: failed
                              ? AppTheme.error
                              : done
                                  ? AppTheme.success
                                  : AppTheme.accentBright,
                        ),
                        label: Text(job.fileName, style: const TextStyle(fontSize: 11)),
                        backgroundColor: AppTheme.surfaceElevated,
                        side: BorderSide(
                          color: failed
                              ? AppTheme.error.withValues(alpha: 0.5)
                              : AppTheme.cardBorder,
                        ),
                        onPressed: failed && job.jobId != null && onRetryJob != null && !sessionActive
                            ? () => onRetryJob!(job)
                            : null,
                        deleteIcon: failed && onRetryJob != null
                            ? const Icon(Icons.refresh_rounded, size: 16)
                            : null,
                        onDeleted: failed && job.jobId != null && onRetryJob != null && !sessionActive
                            ? () => onRetryJob!(job)
                            : null,
                        deleteButtonTooltipMessage: l10n.retryThisFile,
                      );
                    },
                  ),
                ),
              ],
              const SizedBox(height: 14),
              Row(
                children: [
                  const Text('🤖', style: TextStyle(fontSize: 24)),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          l10n.claudeVision,
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: AppTheme.accentBright,
                          ),
                        ),
                        Text(l10n.claudeVisionSub, style: Theme.of(context).textTheme.bodySmall),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              ...List.generate(steps.length, (i) {
                final done = !pipelineFailed && i < activeStep;
                final active = !pipelineFailed && i == activeStep && sessionActive;
                final failedHere = pipelineFailed && i == activeStep;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    decoration: BoxDecoration(
                      color: failedHere
                          ? AppTheme.error.withValues(alpha: 0.1)
                          : active
                              ? AppTheme.accent.withValues(alpha: 0.12)
                              : AppTheme.surfaceElevated,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: failedHere
                            ? AppTheme.error.withValues(alpha: 0.5)
                            : active
                                ? AppTheme.accent.withValues(alpha: 0.5)
                                : AppTheme.cardBorder,
                      ),
                    ),
                    child: Row(
                      children: [
                        Text(steps[i].$2, style: const TextStyle(fontSize: 18)),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            steps[i].$1,
                            style: TextStyle(
                              fontWeight: active || failedHere ? FontWeight.w700 : FontWeight.w500,
                              color: done || active || failedHere
                                  ? AppTheme.textPrimary
                                  : AppTheme.textMuted,
                            ),
                          ),
                        ),
                        if (failedHere)
                          const Icon(Icons.error_outline_rounded, color: AppTheme.error, size: 18)
                        else if (active)
                          const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        else if (done)
                          const Icon(Icons.check_circle, color: AppTheme.success, size: 18),
                      ],
                    ),
                  ),
                );
              }),
              if (hasFailedJobs) ...[
                const SizedBox(height: 8),
                ...failedJobs.map(
                  (j) => Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Text(
                            '${j.fileName}: ${humanizeJobError(j.error, l10n)}',
                            style: const TextStyle(fontSize: 12, color: AppTheme.error, height: 1.35),
                          ),
                        ),
                        if (j.jobId != null && onRetryJob != null)
                          TextButton(
                            onPressed: sessionActive ? null : () => onRetryJob!(j),
                            child: Text(l10n.retryFile),
                          ),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        SizedBox(
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: planCount == 0 || calcRunning || sessionActive ? null : onRunCalc,
            icon: calcRunning
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Text('🤖'),
            label: Text(l10n.analyzePlans),
            style: FilledButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              backgroundColor: AppTheme.accent,
            ),
          ),
        ),
      ],
    );
  }

  /// Returns the highlighted step index. When [pipelineFailed], returns the step
  /// that should show the error icon (never keeps a spinner running).
  int _activeStep(
    List<FileJobState> jobs,
    int planCount,
    bool calcRunning,
    bool pipelineFailed,
  ) {
    if (pipelineFailed) {
      if (jobs.any((j) => j.phase == FileJobPhase.failed && j.jobId == null)) return 0;
      if (jobs.any((j) => j.phase == FileJobPhase.failed)) return 2;
      return 5; // calc / BOQ failure
    }
    if (calcRunning) return 5;
    if (jobs.any((j) => j.phase == FileJobPhase.uploading || j.phase == FileJobPhase.picking)) {
      return 0;
    }
    if (jobs.any((j) => j.phase == FileJobPhase.queued)) return 1;
    if (jobs.any((j) => j.phase == FileJobPhase.processing)) return 2;
    if (planCount > 0 && jobs.any((j) => !j.isTerminal)) return 3;
    if (planCount > 0) return 6; // all done — past last step
    return 0;
  }
}
