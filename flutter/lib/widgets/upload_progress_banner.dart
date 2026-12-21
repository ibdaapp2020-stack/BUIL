import 'package:flutter/material.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../models/file_job_state.dart';
import '../theme/app_theme.dart';
import 'kammut_card.dart';

class UploadProgressBanner extends StatelessWidget {
  const UploadProgressBanner({
    super.key,
    required this.session,
    required this.l10n,
  });

  final UploadSessionState session;
  final AppLocalizations l10n;

  String _statusLabel() {
    return switch (session.dominantPhase) {
      FileJobPhase.uploading => l10n.uploadingFiles(
          session.currentUploadIndex.clamp(1, session.jobs.length),
          session.jobs.length,
        ),
      FileJobPhase.queued => l10n.filesQueued(session.jobs.length - session.doneCount),
      FileJobPhase.processing => l10n.analyzingPlans(session.doneCount, session.jobs.length),
      FileJobPhase.done => l10n.uploadComplete(session.doneCount),
      FileJobPhase.failed => l10n.uploadPartialFail(session.doneCount, session.failedCount),
      _ => l10n.uploadProgress,
    };
  }

  @override
  Widget build(BuildContext context) {
    if (session.jobs.isEmpty) return const SizedBox.shrink();

    final failed = session.failedCount > 0 && !session.isActive;
    final allFailed = failed && session.doneCount == 0;
    final statusColor = allFailed
        ? AppTheme.error
        : failed
            ? AppTheme.warning
            : AppTheme.accentBright;
    final firstError = session.jobs
        .map((j) => j.error)
        .whereType<String>()
        .where((e) => e.isNotEmpty);

    return KammutCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              if (session.isActive)
                const SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(strokeWidth: 2.5),
                )
              else
                Icon(
                  allFailed
                      ? Icons.error_outline_rounded
                      : failed
                          ? Icons.warning_amber_rounded
                          : Icons.check_circle_rounded,
                  color: allFailed
                      ? AppTheme.error
                      : failed
                          ? AppTheme.warning
                          : AppTheme.success,
                  size: 22,
                ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  _statusLabel(),
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 14,
                    color: allFailed ? AppTheme.error : null,
                  ),
                ),
              ),
              Text(
                session.isActive ? '${session.overallPercent}%' : (failed ? '!' : '100%'),
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  color: statusColor,
                  fontSize: 15,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(
              value: session.isActive ? session.overallPercent / 100 : 1,
              minHeight: 8,
              backgroundColor: AppTheme.cardBorder,
              color: allFailed
                  ? AppTheme.error
                  : failed
                      ? AppTheme.warning
                      : AppTheme.accent,
            ),
          ),
          if (!session.isActive && firstError.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              firstError.first,
              style: TextStyle(
                fontSize: 12,
                color: allFailed ? AppTheme.error : AppTheme.warning,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
