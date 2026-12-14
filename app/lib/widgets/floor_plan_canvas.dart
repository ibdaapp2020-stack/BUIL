import 'dart:math' as math;

import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../utils/boq_helpers.dart';

/// Pan/zoom floor-plan canvas — rooms use normalized bbox [0–100] on a large virtual surface.
class FloorPlanCanvas extends StatefulWidget {
  const FloorPlanCanvas({
    super.key,
    required this.rooms,
    this.onRoomTap,
    this.onGestureLockChanged,
    this.height = 300,
    this.hint = '',
    this.roomCountLabel = '',
  });

  final List<dynamic> rooms;
  final void Function(String roomId, String name)? onRoomTap;
  /// Called while fingers are on the canvas — parent scroll should pause.
  final ValueChanged<bool>? onGestureLockChanged;
  final double height;
  final String hint;
  final String roomCountLabel;

  static const canvasSize = 1000.0;

  static List<double>? extractBbox(dynamic room) {
    dynamic bboxRaw = room['bbox'];
    if (bboxRaw is Map) {
      bboxRaw = bboxRaw['bbox'];
    }
    if (bboxRaw is! List || bboxRaw.length < 4) {
      final dims = room['dimensions'];
      if (dims is Map) {
        final geom = dims['geometry'];
        if (geom is Map && geom['bbox'] is List) {
          bboxRaw = geom['bbox'];
        }
      }
    }
    if (bboxRaw is! List || bboxRaw.length < 4) return null;
    return normalizeBbox(bboxRaw.map((e) => (e as num).toDouble()).toList());
  }

  /// Accept 0–1 or 0–100 coords; ensure x1≤x2, y1≤y2.
  static List<double>? normalizeBbox(List<double> raw) {
    if (raw.length < 4) return null;
    var x1 = raw[0], y1 = raw[1], x2 = raw[2], y2 = raw[3];
    if ([x1, y1, x2, y2].every((v) => v >= 0 && v <= 1.5)) {
      x1 *= 100;
      y1 *= 100;
      x2 *= 100;
      y2 *= 100;
    }
    if (x1 > x2) {
      final t = x1;
      x1 = x2;
      x2 = t;
    }
    if (y1 > y2) {
      final t = y1;
      y1 = y2;
      y2 = t;
    }
    return [
      x1.clamp(0.0, 100.0),
      y1.clamp(0.0, 100.0),
      x2.clamp(0.0, 100.0),
      y2.clamp(0.0, 100.0),
    ];
  }

  static String? roomTypeOf(dynamic room) {
    final dims = room['dimensions'];
    if (dims is Map) {
      final t = dims['room_type']?.toString();
      if (t != null && t.isNotEmpty) return t;
    }
    return room['roomType']?.toString();
  }

  static bool isHallway(dynamic room) {
    final t = roomTypeOf(room);
    if (t == 'hall') return true;
    final name = room['name']?.toString() ?? '';
    return name.contains('מעבר') || name.contains('מסדרון') || name.toLowerCase().contains('hall');
  }

  @override
  State<FloorPlanCanvas> createState() => _FloorPlanCanvasState();
}

class _RoomLayout {
  _RoomLayout({required this.room, required this.rect});
  final dynamic room;
  Rect rect;

  double get area => rect.width * rect.height;
}

Rect? _contentBounds(List<_RoomLayout> layouts, {double pad = 32}) {
    if (layouts.isEmpty) return null;
    final cs = FloorPlanCanvas.canvasSize;
    var minX = double.infinity;
    var minY = double.infinity;
    var maxX = double.negativeInfinity;
    var maxY = double.negativeInfinity;

    for (final layout in layouts) {
      final r = layout.rect;
      minX = math.min(minX, r.left / 100 * cs);
      minY = math.min(minY, r.top / 100 * cs);
      maxX = math.max(maxX, r.right / 100 * cs);
      maxY = math.max(maxY, r.bottom / 100 * cs);
    }

    return Rect.fromLTRB(minX - pad, minY - pad, maxX + pad, maxY + pad);
}

/// Separate overlapping room boxes for display while keeping approximate layout.
List<_RoomLayout> _layoutRooms(List<dynamic> rooms) {
    final layouts = <_RoomLayout>[];
    for (final room in rooms) {
      final bbox = FloorPlanCanvas.extractBbox(room);
      if (bbox == null) continue;
      layouts.add(_RoomLayout(
        room: room,
        rect: Rect.fromLTRB(bbox[0], bbox[1], bbox[2], bbox[3]),
      ));
    }

    if (layouts.length < 2) return layouts;

    // Large rooms stay anchored; smaller rooms get nudged away from overlaps.
    layouts.sort((a, b) => b.area.compareTo(a.area));

    const gap = 0.6;
    const maxPasses = 120;
    for (var pass = 0; pass < maxPasses; pass++) {
      var moved = false;
      for (var i = 0; i < layouts.length; i++) {
        for (var j = i + 1; j < layouts.length; j++) {
          final a = layouts[i];
          final b = layouts[j];
          if (FloorPlanCanvas.isHallway(a.room) || FloorPlanCanvas.isHallway(b.room)) continue;

          final overlapW = math.min(a.rect.right, b.rect.right) - math.max(a.rect.left, b.rect.left);
          final overlapH = math.min(a.rect.bottom, b.rect.bottom) - math.max(a.rect.top, b.rect.top);
          if (overlapW <= 0 || overlapH <= 0) continue;

          moved = true;
          final mover = layouts[j];
          final anchor = layouts[i];

          if (overlapW < overlapH) {
            final push = overlapW + gap;
            if (mover.rect.center.dx >= anchor.rect.center.dx) {
              mover.rect = mover.rect.shift(Offset(push, 0));
            } else {
              mover.rect = mover.rect.shift(Offset(-push, 0));
            }
          } else {
            final push = overlapH + gap;
            if (mover.rect.center.dy >= anchor.rect.center.dy) {
              mover.rect = mover.rect.shift(Offset(0, push));
            } else {
              mover.rect = mover.rect.shift(Offset(0, -push));
            }
          }
        }
      }
      if (!moved) break;
    }

    _fitLayoutsToBounds(layouts);
    return layouts;
}

void _fitLayoutsToBounds(List<_RoomLayout> layouts) {
    if (layouts.isEmpty) return;

    var minX = double.infinity;
    var minY = double.infinity;
    var maxX = double.negativeInfinity;
    var maxY = double.negativeInfinity;
    for (final l in layouts) {
      minX = math.min(minX, l.rect.left);
      minY = math.min(minY, l.rect.top);
      maxX = math.max(maxX, l.rect.right);
      maxY = math.max(maxY, l.rect.bottom);
    }

    const margin = 4.0;
    final contentW = maxX - minX;
    final contentH = maxY - minY;
    if (contentW <= 0 || contentH <= 0) return;

    final avail = 100.0 - margin * 2;
    final scale = math.min(avail / contentW, avail / contentH).clamp(0.35, 1.0);
    final offsetX = margin + (avail - contentW * scale) / 2 - minX * scale;
    final offsetY = margin + (avail - contentH * scale) / 2 - minY * scale;

    for (final l in layouts) {
      l.rect = Rect.fromLTRB(
        l.rect.left * scale + offsetX,
        l.rect.top * scale + offsetY,
        l.rect.right * scale + offsetX,
        l.rect.bottom * scale + offsetY,
      );
    }
}

class _FloorPlanCanvasState extends State<FloorPlanCanvas> {
  final _transform = TransformationController();
  bool _needsFit = true;
  String _roomsKey = '';
  double _viewportW = 0;
  double _viewportH = 0;
  Offset? _pointerDown;
  bool _pointerMoved = false;
  int _pointerCount = 0;
  bool _viewerInteracting = false;

  @override
  void dispose() {
    widget.onGestureLockChanged?.call(false);
    _transform.dispose();
    super.dispose();
  }

  String _fingerprint(List<dynamic> rooms) {
    final buf = StringBuffer();
    for (final r in rooms) {
      final bb = FloorPlanCanvas.extractBbox(r);
      buf.write('${r['id']}:$bb;');
    }
    return buf.toString();
  }

  @override
  void didUpdateWidget(FloorPlanCanvas oldWidget) {
    super.didUpdateWidget(oldWidget);
    final key = _fingerprint(widget.rooms);
    if (key != _roomsKey) {
      _roomsKey = key;
      _needsFit = true;
    }
  }

  void _fitToView(double viewportW, double viewportH, List<_RoomLayout> layouts) {
    final cs = FloorPlanCanvas.canvasSize;
    final bounds = _contentBounds(layouts) ?? Rect.fromLTWH(0, 0, cs, cs);

    final scaleX = viewportW / bounds.width;
    final scaleY = viewportH / bounds.height;
    final scale = math.min(scaleX, scaleY).clamp(0.2, 5.0);

    final tx = viewportW / 2 - bounds.center.dx * scale;
    final ty = viewportH / 2 - bounds.center.dy * scale;

    _transform.value = Matrix4.identity()
      ..translateByDouble(tx, ty, 0, 1)
      ..scaleByDouble(scale, scale, 1, 1);
    _needsFit = false;
  }

  void _zoomBy(double factor) {
    if (_viewportW <= 0 || _viewportH <= 0) return;
    final focal = Offset(_viewportW / 2, _viewportH / 2);
    final m = _transform.value.clone();
    final scale = m.getMaxScaleOnAxis();
    final next = (scale * factor).clamp(0.2, 5.0);
    final ratio = next / scale;

    m.translateByDouble(focal.dx, focal.dy, 0, 1);
    m.scaleByDouble(ratio, ratio, 1, 1);
    m.translateByDouble(-focal.dx, -focal.dy, 0, 1);
    _transform.value = m;
  }

  List<_RoomLayout> get _layouts {
    final layouts = _layoutRooms(widget.rooms);
    layouts.sort((a, b) => a.area.compareTo(b.area)); // large rooms below, small on top
    return layouts;
  }

  Rect _layoutSceneRect(_RoomLayout layout) {
    final cs = FloorPlanCanvas.canvasSize;
    final r = layout.rect;
    return Rect.fromLTRB(
      r.left / 100 * cs,
      r.top / 100 * cs,
      r.right / 100 * cs,
      r.bottom / 100 * cs,
    );
  }

  void _onPointerDown(PointerDownEvent event) {
    widget.onGestureLockChanged?.call(true);
    _pointerCount++;
    if (_pointerCount == 1) {
      _pointerDown = event.localPosition;
      _pointerMoved = false;
    } else {
      _pointerMoved = true;
    }
  }

  void _onPointerMove(PointerMoveEvent event) {
    if (_pointerDown != null && (event.localPosition - _pointerDown!).distance > 14) {
      _pointerMoved = true;
    }
  }

  void _onPointerUp(PointerUpEvent event, List<_RoomLayout> layouts) {
    _pointerCount = math.max(0, _pointerCount - 1);
    final wasTap = !_pointerMoved && !_viewerInteracting && _pointerCount == 0 && _pointerDown != null;
    _pointerDown = null;

    if (_pointerCount == 0) {
      widget.onGestureLockChanged?.call(false);
    }

    if (!wasTap || widget.onRoomTap == null) return;

    final scene = _transform.toScene(event.localPosition);
    for (final layout in layouts.reversed) {
      if (_layoutSceneRect(layout).contains(scene)) {
        final room = layout.room;
        widget.onRoomTap!(room['id']?.toString() ?? '', room['name']?.toString() ?? '');
        break;
      }
    }
  }

  void _onPointerCancel(PointerCancelEvent event) {
    _pointerCount = math.max(0, _pointerCount - 1);
    _pointerDown = null;
    _pointerMoved = true;
    if (_pointerCount == 0) {
      widget.onGestureLockChanged?.call(false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final layouts = _layouts;
    if (layouts.isEmpty) return const SizedBox.shrink();

    if (_roomsKey.isEmpty) _roomsKey = _fingerprint(widget.rooms);

    return Container(
      height: widget.height,
      decoration: BoxDecoration(
        color: AppTheme.surfaceElevated,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.cardBorder),
        boxShadow: [
          BoxShadow(
            color: AppTheme.accent.withValues(alpha: 0.06),
            blurRadius: 20,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: Column(
          children: [
            _Toolbar(
              roomCountLabel: widget.roomCountLabel,
              hint: widget.hint,
              onZoomIn: () => _zoomBy(1.25),
              onZoomOut: () => _zoomBy(0.8),
              onFit: () => setState(() => _needsFit = true),
            ),
            Expanded(
              child: LayoutBuilder(
                builder: (context, constraints) {
                  _viewportW = constraints.maxWidth;
                  _viewportH = constraints.maxHeight;

                  if (_needsFit) {
                    WidgetsBinding.instance.addPostFrameCallback((_) {
                      if (!mounted) return;
                      _fitToView(constraints.maxWidth, constraints.maxHeight, layouts);
                      setState(() {});
                    });
                  }

                  return ClipRect(
                    child: SizedBox(
                      width: constraints.maxWidth,
                      height: constraints.maxHeight,
                      child: Listener(
                        behavior: HitTestBehavior.opaque,
                        onPointerDown: _onPointerDown,
                        onPointerMove: _onPointerMove,
                        onPointerUp: (e) => _onPointerUp(e, layouts),
                        onPointerCancel: _onPointerCancel,
                        child: InteractiveViewer(
                          transformationController: _transform,
                          constrained: false,
                          minScale: 0.15,
                          maxScale: 6,
                          boundaryMargin: const EdgeInsets.all(80),
                          panEnabled: true,
                          scaleEnabled: true,
                          clipBehavior: Clip.hardEdge,
                          onInteractionStart: (_) => _viewerInteracting = false,
                          onInteractionUpdate: (details) {
                            if (details.pointerCount > 1 ||
                                details.scale != 1.0 ||
                                details.focalPointDelta.distance > 1.5) {
                              _viewerInteracting = true;
                            }
                          },
                          onInteractionEnd: (_) {
                            Future.microtask(() {
                              if (mounted) _viewerInteracting = false;
                            });
                          },
                          child: SizedBox(
                            width: FloorPlanCanvas.canvasSize,
                            height: FloorPlanCanvas.canvasSize,
                            child: Stack(
                              clipBehavior: Clip.hardEdge,
                              children: [
                                const CustomPaint(
                                  size: Size(FloorPlanCanvas.canvasSize, FloorPlanCanvas.canvasSize),
                                  painter: _GridPainter(),
                                ),
                                ...layouts.map((layout) => _RoomTile(layout: layout)),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Toolbar extends StatelessWidget {
  const _Toolbar({
    required this.roomCountLabel,
    required this.hint,
    required this.onZoomIn,
    required this.onZoomOut,
    required this.onFit,
  });

  final String roomCountLabel;
  final String hint;
  final VoidCallback onZoomIn;
  final VoidCallback onZoomOut;
  final VoidCallback onFit;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: AppTheme.card.withValues(alpha: 0.85),
        border: Border(bottom: BorderSide(color: AppTheme.cardBorder.withValues(alpha: 0.6))),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: AppTheme.accent.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              roomCountLabel,
              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppTheme.accentBright),
            ),
          ),
          const SizedBox(width: 8),
          const Icon(Icons.swipe_rounded, size: 14, color: AppTheme.textMuted),
          const SizedBox(width: 4),
          Expanded(
            child: Text(
              hint,
              style: TextStyle(fontSize: 10, color: AppTheme.textMuted),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          _ZoomBtn(icon: Icons.remove_rounded, onTap: onZoomOut),
          _ZoomBtn(icon: Icons.fit_screen_rounded, onTap: onFit),
          _ZoomBtn(icon: Icons.add_rounded, onTap: onZoomIn),
        ],
      ),
    );
  }
}

class _ZoomBtn extends StatelessWidget {
  const _ZoomBtn({required this.icon, required this.onTap});
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppTheme.surface,
      borderRadius: BorderRadius.circular(8),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(8),
        child: Padding(
          padding: const EdgeInsets.all(6),
          child: Icon(icon, size: 16, color: AppTheme.textSecondary),
        ),
      ),
    );
  }
}

class _RoomTile extends StatelessWidget {
  const _RoomTile({required this.layout});

  final _RoomLayout layout;

  @override
  Widget build(BuildContext context) {
    final room = layout.room;
    final rect = layout.rect;
    final cs = FloorPlanCanvas.canvasSize;

    final left = rect.left / 100 * cs;
    final top = rect.top / 100 * cs;
    final width = (rect.width / 100 * cs).clamp(10.0, cs - left);
    final height = (rect.height / 100 * cs).clamp(10.0, cs - top);

    final name = room['name']?.toString() ?? '';
    final area = room['areaM2'] ?? room['area_m2'];
    final roomType = FloorPlanCanvas.roomTypeOf(room);
    final color = roomColor(name, roomType);
    final isHall = FloorPlanCanvas.isHallway(room);

    return Positioned(
      left: left,
      top: top,
      width: width,
      height: height,
      child: IgnorePointer(
        child: Container(
          decoration: BoxDecoration(
            color: isHall ? Colors.transparent : color.withValues(alpha: 0.32),
            border: Border.all(
              color: color.withValues(alpha: isHall ? 0.55 : 0.85),
              width: isHall ? 1.2 : 1.5,
            ),
            borderRadius: BorderRadius.circular(6),
            boxShadow: isHall
                ? null
                : [
                    BoxShadow(
                      color: color.withValues(alpha: 0.15),
                      blurRadius: 4,
                      offset: const Offset(0, 1),
                    ),
                  ],
          ),
          padding: const EdgeInsets.all(3),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.topCenter,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  name,
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    color: isHall ? AppTheme.textSecondary : AppTheme.textPrimary,
                    shadows: isHall ? null : const [Shadow(color: Colors.black54, blurRadius: 2)],
                  ),
                ),
                if (area != null && !isHall)
                  Text(
                    '${formatQty(num.tryParse(area.toString()) ?? 0)}m²',
                    style: TextStyle(fontSize: 9, fontWeight: FontWeight.w600, color: color),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _GridPainter extends CustomPainter {
  const _GridPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final bg = Paint()..color = const Color(0xFF0E1A2E);
    canvas.drawRect(Offset.zero & size, bg);

    final minor = Paint()
      ..color = AppTheme.cardBorder.withValues(alpha: 0.35)
      ..strokeWidth = 0.5;
    final major = Paint()
      ..color = AppTheme.accent.withValues(alpha: 0.12)
      ..strokeWidth = 1;

    const step = 50.0;
    for (var x = 0.0; x <= size.width; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), x % 100 == 0 ? major : minor);
    }
    for (var y = 0.0; y <= size.height; y += step) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), y % 100 == 0 ? major : minor);
    }

    final border = Paint()
      ..color = AppTheme.accent.withValues(alpha: 0.25)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    canvas.drawRect(Rect.fromLTWH(8, 8, size.width - 16, size.height - 16), border);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
