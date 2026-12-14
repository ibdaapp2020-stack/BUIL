enum FileJobPhase { picking, uploading, queued, processing, done, failed }

class FileJobState {
  FileJobState({
    required this.fileName,
    this.jobId,
    this.phase = FileJobPhase.picking,
    this.progress = 0,
    this.uploadIndex = 0,
    this.error,
  });

  final String fileName;
  String? jobId;
  FileJobPhase phase;
  int progress;
  int uploadIndex;
  String? error;

  bool get isTerminal => phase == FileJobPhase.done || phase == FileJobPhase.failed;

  /// 0–100 combined upload + server processing progress for this file.
  int get overallPercent {
    return switch (phase) {
      FileJobPhase.picking => 0,
      FileJobPhase.uploading => 15,
      FileJobPhase.queued => 25,
      FileJobPhase.processing => 30 + (progress * 70 ~/ 100),
      FileJobPhase.done => 100,
      FileJobPhase.failed => progress,
    };
  }
}

class UploadSessionState {
  UploadSessionState({required this.jobs, this.currentUploadIndex = 0});

  final List<FileJobState> jobs;
  int currentUploadIndex;

  bool get isActive => jobs.any((j) => !j.isTerminal);

  int get doneCount => jobs.where((j) => j.phase == FileJobPhase.done).length;
  int get failedCount => jobs.where((j) => j.phase == FileJobPhase.failed).length;

  int get overallPercent {
    if (jobs.isEmpty) return 0;
    final sum = jobs.fold<int>(0, (a, j) => a + j.overallPercent);
    return (sum / jobs.length).round().clamp(0, 100);
  }

  FileJobPhase get dominantPhase {
    if (jobs.any((j) => j.phase == FileJobPhase.uploading)) return FileJobPhase.uploading;
    if (jobs.any((j) => j.phase == FileJobPhase.processing)) return FileJobPhase.processing;
    if (jobs.any((j) => j.phase == FileJobPhase.queued)) return FileJobPhase.queued;
    if (jobs.every((j) => j.phase == FileJobPhase.done)) return FileJobPhase.done;
    if (jobs.any((j) => j.phase == FileJobPhase.failed)) return FileJobPhase.failed;
    return FileJobPhase.picking;
  }
}
