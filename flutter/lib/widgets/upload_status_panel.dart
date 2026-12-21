import 'package:flutter/material.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../models/file_job_state.dart';
import '../theme/app_theme.dart';
import '../utils/job_error_messages.dart';
import 'kammut_card.dart';

class UploadStatusPanel extends StatelessWidget {
  const UploadStatusPanel({
    super.key,
    required this.jobs,
    required this.l10n,
    this.onRetryJob,
  });

  final List<FileJobState> jobs;
  final AppLocalizations l10n;
  final void Function(FileJobState job)? onRetryJob;

  @override
  Widget build(BuildContext context) {
    if (jobs.isEmpty) return const SizedBox.shrink();

    final done = jobs.where((j) => j.phase == FileJobPhase.done).length;
    final failed = jobs.where((j) => j.phase == FileJobPhase.failed).length;
    final active = jobs.length - done - failed;

    return KammutCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SectionHeader(
            title: l10n.uploadProgress,
            subtitle: l10n.uploadProgressSummary(done, failed, active, jobs.length),
          ),
          const SizedBox(height: 12),
          ...jobs.map((j) => _JobRow(job: j, l10n: l10n, onRetry: onRetryJob)),
        ],
      ),
    );
  }
}

class _JobRow extends StatelessWidget {
  const _JobRow({required this.job, required this.l10n, this.onRetry});

  final FileJobState job;
  final AppLocalizations l10n;
  final void Function(FileJobState job)? onRetry;

  String _label() {
    return switch (job.phase) {
      FileJobPhase.picking => l10n.phasePicking,
      FileJobPhase.uploading => l10n.phaseUploading,
      FileJobPhase.queued => l10n.jobQueued,
      FileJobPhase.processing => l10n.jobProcessing,
      FileJobPhase.done => l10n.jobDone,
      FileJobPhase.failed => l10n.jobFailed,
    };
  }

  IconData _icon() {
    return switch (job.phase) {
      FileJobPhase.done => Icons.check_circle_rounded,
      FileJobPhase.failed => Icons.error_outline_rounded,
      FileJobPhase.uploading || FileJobPhase.processing => Icons.sync_rounded,
      _ => Icons.schedule_rounded,
    };
  }

  Color _color() {
    return switch (job.phase) {
      FileJobPhase.done => AppTheme.success,
      FileJobPhase.failed => AppTheme.error,
      FileJobPhase.processing || FileJobPhase.uploading => AppTheme.accent,
      _ => AppTheme.warning,
    };
  }

  @override
  Widget build(BuildContext context) {
    final canRetry =
        job.phase == FileJobPhase.failed && job.jobId != null && onRetry != null;
    final errorText =
        job.error != null ? humanizeJobError(job.error, l10n) : null;

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(_icon(), color: _color(), size: 22),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  job.fileName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                Text(_label(), style: const TextStyle(fontSize: 12, color: AppTheme.textMuted)),
                if (errorText != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      errorText,
                      style: const TextStyle(fontSize: 11, color: AppTheme.error, height: 1.3),
                    ),
                  ),
                if (canRetry)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: TextButton.icon(
                      onPressed: () => onRetry!(job),
                      icon: const Icon(Icons.refresh_rounded, size: 16),
                      label: Text(l10n.retryThisFile),
                      style: TextButton.styleFrom(
                        foregroundColor: AppTheme.accentBright,
                        padding: EdgeInsets.zero,
                        minimumSize: const Size(0, 28),
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        visualDensity: VisualDensity.compact,
                      ),
                    ),
                  ),
              ],
            ),
          ),
          if (!job.isTerminal)
            Expanded(
              flex: 2,
              child: Padding(
                padding: const EdgeInsets.only(left: 8, top: 4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      '${job.overallPercent}%',
                      style: const TextStyle(
                        fontSize: 11,
                        color: AppTheme.accentBright,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 4),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: job.overallPercent / 100,
                        minHeight: 5,
                        backgroundColor: AppTheme.cardBorder,
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class PipelineStepper extends StatelessWidget {
  const PipelineStepper({super.key, required this.currentStep, required this.l10n});

  final int currentStep;
  final AppLocalizations l10n;

  @override
  Widget build(BuildContext context) {
    final steps = [l10n.stepUpload, l10n.stepVision, l10n.stepValidate, l10n.stepCalculate];
    return KammutCard(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 16),
      child: Row(
        children: List.generate(steps.length * 2 - 1, (i) {
          if (i.isOdd) {
            final lineIdx = i ~/ 2;
            return Expanded(
              child: Container(
                height: 2,
                color: lineIdx < currentStep ? AppTheme.accent : AppTheme.cardBorder,
              ),
            );
          }
          final stepIdx = i ~/ 2;
          final active = stepIdx <= currentStep;
          return Column(
            children: [
              CircleAvatar(
                radius: 14,
                backgroundColor: active ? AppTheme.accent : AppTheme.cardBorder,
                child: Text(
                  '${stepIdx + 1}',
                  style: TextStyle(fontSize: 12, color: active ? Colors.white : AppTheme.textMuted),
                ),
              ),
              const SizedBox(height: 4),
              SizedBox(
                width: 64,
                child: Text(
                  steps[stepIdx],
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 10,
                    color: active ? AppTheme.accentBright : AppTheme.textMuted,
                  ),
                ),
              ),
            ],
          );
        }),
      ),
    );
  }
}
