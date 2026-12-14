import '../models/file_job_state.dart';

/// Shared vision/calc job polling — waits while workers are actually busy.
///
/// Old UI budgets (~4–22 min hard cut) marked jobs timed-out while Claude was
/// still analyzing large PDFs. This poller:
/// - waits up to [absoluteMax] overall
/// - never abandons a job that is processing with recent progress
/// - only fails "still queued" if nothing ever starts within [workerDeadTimeout]
class JobPoller {
  JobPoller._();

  static const pollInterval = Duration(seconds: 2);
  static const workerDeadTimeout = Duration(minutes: 3);
  static const stuckProcessingTimeout = Duration(minutes: 25);
  static const absoluteMax = Duration(minutes: 90);

  static Future<void> poll({
    required List<FileJobState> jobs,
    required Future<List<Map<String, dynamic>>> Function(List<String> ids) fetchBatch,
    required Future<Map<String, dynamic>> Function(String id) fetchOne,
    required String analysisTimedOutMsg,
    required String queueDidNotStartMsg,
    required String analysisFailedMsg,
    void Function()? onUpdate,
    Future<void> Function()? onPeriodicRefresh,
  }) async {
    for (final job in jobs) {
      if (!job.isTerminal && (job.jobId == null || job.jobId!.isEmpty)) {
        job.phase = FileJobPhase.failed;
        job.error = queueDidNotStartMsg;
      }
    }
    onUpdate?.call();

    final active = jobs.where((j) => j.jobId != null && !j.isTerminal).toList();
    if (active.isEmpty) return;

    final started = DateTime.now();
    final lastChange = <String, DateTime>{for (final j in active) j.jobId!: started};
    final lastProgress = <String, int>{for (final j in active) j.jobId!: j.progress};
    final pollErrors = <String, int>{};
    var everSawProcessing = false;
    var refreshCounter = 0;

    while (active.any((j) => !j.isTerminal)) {
      final now = DateTime.now();
      final elapsed = now.difference(started);

      try {
        final ids = active.where((j) => !j.isTerminal).map((j) => j.jobId!).toList();
        final statuses = await fetchBatch(ids);
        final byId = {for (final s in statuses) s['id']?.toString() ?? '': s};

        for (final job in active) {
          if (job.isTerminal) continue;
          var data = byId[job.jobId!];
          if (data == null) {
            try {
              data = await fetchOne(job.jobId!);
            } catch (_) {
              final n = (pollErrors[job.jobId!] ?? 0) + 1;
              pollErrors[job.jobId!] = n;
              if (n >= 30) {
                job.phase = FileJobPhase.failed;
                job.error = analysisTimedOutMsg;
              }
              continue;
            }
          }
          pollErrors[job.jobId!] = 0;
          _apply(job, data, analysisFailedMsg);
          if (job.phase == FileJobPhase.processing) everSawProcessing = true;

          final prev = lastProgress[job.jobId!] ?? -1;
          if (job.progress != prev || job.isTerminal) {
            lastProgress[job.jobId!] = job.progress;
            lastChange[job.jobId!] = now;
          }
        }
      } catch (_) {
        for (final job in active) {
          if (job.isTerminal) continue;
          try {
            final data = await fetchOne(job.jobId!);
            pollErrors[job.jobId!] = 0;
            _apply(job, data, analysisFailedMsg);
            if (job.phase == FileJobPhase.processing) everSawProcessing = true;
            final prev = lastProgress[job.jobId!] ?? -1;
            if (job.progress != prev || job.isTerminal) {
              lastProgress[job.jobId!] = job.progress;
              lastChange[job.jobId!] = now;
            }
          } catch (_) {
            final n = (pollErrors[job.jobId!] ?? 0) + 1;
            pollErrors[job.jobId!] = n;
            if (n >= 30) {
              job.phase = FileJobPhase.failed;
              job.error = analysisTimedOutMsg;
            }
          }
        }
      }

      onUpdate?.call();
      if (!active.any((j) => !j.isTerminal)) break;

      final allQueued = active.every((j) => j.isTerminal || j.phase == FileJobPhase.queued);
      if (!everSawProcessing && allQueued && elapsed >= workerDeadTimeout) {
        for (final job in active) {
          if (!job.isTerminal) {
            job.phase = FileJobPhase.failed;
            job.error = queueDidNotStartMsg;
          }
        }
        onUpdate?.call();
        break;
      }

      for (final job in active) {
        if (job.isTerminal || job.phase != FileJobPhase.processing) continue;
        final since = now.difference(lastChange[job.jobId!] ?? started);
        if (since >= stuckProcessingTimeout) {
          job.phase = FileJobPhase.failed;
          job.error = analysisTimedOutMsg;
        }
      }
      onUpdate?.call();
      if (!active.any((j) => !j.isTerminal)) break;

      if (elapsed >= absoluteMax) {
        for (final job in active) {
          if (job.isTerminal) continue;
          final since = now.difference(lastChange[job.jobId!] ?? started);
          final fresh =
              job.phase == FileJobPhase.processing && since < stuckProcessingTimeout;
          if (!fresh) {
            job.phase = FileJobPhase.failed;
            job.error = analysisTimedOutMsg;
          }
        }
        onUpdate?.call();
        if (!active.any((j) => !j.isTerminal && j.phase == FileJobPhase.processing)) {
          break;
        }
      }

      await Future.delayed(pollInterval);
      refreshCounter++;
      if (refreshCounter % 5 == 0 && onPeriodicRefresh != null) {
        await onPeriodicRefresh();
      }
    }

    for (final job in jobs) {
      if (job.isTerminal) continue;
      job.phase = FileJobPhase.failed;
      job.error = analysisTimedOutMsg;
    }
    onUpdate?.call();
  }

  static void _apply(FileJobState job, Map<String, dynamic> data, String failedMsg) {
    final status = data['status']?.toString();
    job.progress = (data['progress'] as num?)?.toInt() ?? 0;
    job.phase = switch (status) {
      'done' => FileJobPhase.done,
      'failed' => FileJobPhase.failed,
      'processing' => FileJobPhase.processing,
      _ => FileJobPhase.queued,
    };
    if (status == 'failed') {
      job.error = data['error']?.toString() ?? failedMsg;
    }
  }
}
