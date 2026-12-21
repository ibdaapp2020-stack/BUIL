import 'package:flutter/material.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import '../../../models/file_job_state.dart';
import '../../../theme/app_theme.dart';
import '../../../utils/boq_helpers.dart';
import '../../../widgets/floor_plan_canvas.dart';
import '../../../widgets/upload_progress_banner.dart';
import '../../../widgets/upload_status_panel.dart';

class PlanTab extends StatefulWidget {
  const PlanTab({
    super.key,
    required this.projectId,
    required this.planId,
    required this.rooms,
    required this.loading,
    required this.uploading,
    required this.fileJobs,
    required this.session,
    required this.onUpload,
    required this.onRenameRoom,
    this.onRetryJob,
  });

  final String projectId;
  final String? planId;
  final List<dynamic> rooms;
  final bool loading;
  final bool uploading;
  final List<FileJobState> fileJobs;
  final UploadSessionState session;
  final VoidCallback onUpload;
  final void Function(String roomId, String currentName) onRenameRoom;
  final void Function(FileJobState job)? onRetryJob;

  @override
  State<PlanTab> createState() => _PlanTabState();
}

class _PlanTabState extends State<PlanTab> {
  bool _canvasGestureLock = false;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return ListView(
      padding: const EdgeInsets.all(16),
      physics: _canvasGestureLock ? const NeverScrollableScrollPhysics() : const AlwaysScrollableScrollPhysics(),
      children: [
        if (widget.fileJobs.isNotEmpty) ...[
          UploadProgressBanner(session: widget.session, l10n: l10n),
          const SizedBox(height: 12),
          UploadStatusPanel(jobs: widget.fileJobs, l10n: l10n, onRetryJob: widget.onRetryJob),
          const SizedBox(height: 16),
        ],
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppTheme.card,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppTheme.accent.withValues(alpha: 0.35)),
          ),
          child: Row(
            children: [
              Expanded(
                child: Text(l10n.tapRoomHint, style: const TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppTheme.accent.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: AppTheme.accent.withValues(alpha: 0.4)),
                ),
                child: Text(
                  l10n.siStandard,
                  style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppTheme.accentBright),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        if (widget.loading)
          const Center(child: Padding(padding: EdgeInsets.all(32), child: CircularProgressIndicator()))
        else if (widget.rooms.isEmpty)
          _UploadCard(uploading: widget.uploading, l10n: l10n, onTap: widget.uploading ? null : widget.onUpload)
        else ...[
          if (_roomsWithBbox(widget.rooms).isNotEmpty) ...[
            FloorPlanCanvas(
              rooms: widget.rooms,
              height: 360,
              hint: l10n.planCanvasHint,
              roomCountLabel: l10n.planRoomCount(_roomsWithBbox(widget.rooms).length),
              onRoomTap: widget.onRenameRoom,
              onGestureLockChanged: (locked) {
                if (_canvasGestureLock != locked) {
                  setState(() => _canvasGestureLock = locked);
                }
              },
            ),
            const SizedBox(height: 16),
          ],
          _RoomGrid(rooms: widget.rooms, onRename: widget.onRenameRoom, l10n: l10n),
          const SizedBox(height: 16),
          _UploadCard(uploading: widget.uploading, l10n: l10n, onTap: widget.uploading ? null : widget.onUpload),
        ],
      ],
    );
  }

  static List<dynamic> _roomsWithBbox(List<dynamic> rooms) {
    return rooms.where((r) => FloorPlanCanvas.extractBbox(r) != null).toList();
  }
}

class _RoomGrid extends StatelessWidget {
  const _RoomGrid({required this.rooms, required this.onRename, required this.l10n});

  final List<dynamic> rooms;
  final void Function(String roomId, String currentName) onRename;
  final AppLocalizations l10n;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppTheme.surfaceElevated,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.cardBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Text('🏠', style: TextStyle(fontSize: 16)),
              const SizedBox(width: 8),
              Text(
                l10n.planRoomCount(rooms.length),
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: AppTheme.accentBright),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
        spacing: 8,
        runSpacing: 8,
        children: rooms.map((room) {
          final id = room['id']?.toString() ?? '';
          final name = room['name']?.toString() ?? '';
          final areaRaw = room['areaM2'] ?? room['area_m2'];
          final area = areaRaw != null ? num.tryParse(areaRaw.toString()) : null;
          final roomType = room['dimensions'] is Map ? (room['dimensions'] as Map)['room_type']?.toString() : null;
          final color = roomColor(name, roomType);
          final areaStr = area != null && area > 0 ? '${formatQty(area)}m²' : '';

          return GestureDetector(
            onTap: () => onRename(id, name),
            onLongPress: () => onRename(id, name),
            child: Container(
              width: (MediaQuery.sizeOf(context).width - 72) / 2,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.22),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: color.withValues(alpha: 0.55)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                  if (areaStr.isNotEmpty)
                    Text(areaStr, style: TextStyle(fontSize: 12, color: color, fontWeight: FontWeight.w600)),
                ],
              ),
            ),
          );
        }).toList(),
          ),
        ],
      ),
    );
  }
}

class _UploadCard extends StatelessWidget {
  const _UploadCard({required this.uploading, required this.l10n, required this.onTap});

  final bool uploading;
  final AppLocalizations l10n;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppTheme.card,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppTheme.accent.withValues(alpha: 0.4)),
          ),
          child: Column(
            children: [
              Text(uploading ? '☁️' : '📎', style: const TextStyle(fontSize: 32)),
              const SizedBox(height: 8),
              Text(
                uploading ? l10n.phaseUploading : l10n.tapToSelectFiles,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              Text(l10n.supportedFormats, style: Theme.of(context).textTheme.bodySmall),
              if (uploading) ...[
                const SizedBox(height: 12),
                const LinearProgressIndicator(minHeight: 6),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
