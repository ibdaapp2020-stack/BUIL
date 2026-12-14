import 'dart:async';

import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

enum KammutToastType { success, error, info }

class KammutToastHost extends StatefulWidget {
  const KammutToastHost({super.key, required this.child});

  final Widget child;

  static KammutToastHostState? of(BuildContext context) {
    return context.findAncestorStateOfType<KammutToastHostState>();
  }

  @override
  State<KammutToastHost> createState() => KammutToastHostState();
}

class KammutToastHostState extends State<KammutToastHost> {
  _ToastEntry? _active;
  Timer? _timer;
  int _seq = 0;

  void show(String message, KammutToastType type) {
    _timer?.cancel();
    if (_active != null) {
      setState(() => _active = null);
    }
    final id = _seq++;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      setState(() => _active = _ToastEntry(id: id, message: message, type: type));
      _timer = Timer(const Duration(milliseconds: 5000), () => dismiss(id));
    });
  }

  void dismiss(int id) {
    if (_active?.id != id) return;
    _timer?.cancel();
    _timer = null;
    if (!mounted) return;
    setState(() => _active = null);
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final padding = MediaQuery.paddingOf(context);
    final maxWidth = MediaQuery.sizeOf(context).width - 32;

    return Stack(
      fit: StackFit.expand,
      children: [
        widget.child,
        if (_active != null)
          Align(
            alignment: Alignment.bottomCenter,
            child: Padding(
              padding: EdgeInsets.only(
                left: 16,
                right: 16,
                bottom: padding.bottom + 12,
              ),
              child: ConstrainedBox(
                constraints: BoxConstraints(maxWidth: maxWidth),
                child: _KammutToastCard(
                  key: ValueKey(_active!.id),
                  message: _active!.message,
                  type: _active!.type,
                  onDismiss: () => dismiss(_active!.id),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _ToastEntry {
  const _ToastEntry({required this.id, required this.message, required this.type});
  final int id;
  final String message;
  final KammutToastType type;
}

class KammutToast {
  static void success(BuildContext context, String message) =>
      _show(context, message, KammutToastType.success);

  static void error(BuildContext context, String message) =>
      _show(context, message, KammutToastType.error);

  static void info(BuildContext context, String message) =>
      _show(context, message, KammutToastType.info);

  static void _show(BuildContext context, String message, KammutToastType type) {
    KammutToastHost.of(context)?.show(message, type);
  }
}

class _KammutToastCard extends StatefulWidget {
  const _KammutToastCard({
    super.key,
    required this.message,
    required this.type,
    required this.onDismiss,
  });

  final String message;
  final KammutToastType type;
  final VoidCallback onDismiss;

  @override
  State<_KammutToastCard> createState() => _KammutToastCardState();
}

class _KammutToastCardState extends State<_KammutToastCard> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  late final Animation<Offset> _slide;
  bool _closing = false;
  double _dragX = 0;

  static const _dismissDistance = 72.0;
  static const _dismissVelocity = 420.0;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 280));
    _slide = Tween<Offset>(begin: const Offset(0, 0.25), end: Offset.zero).animate(
      CurvedAnimation(parent: _ctrl, curve: Curves.easeOutCubic),
    );
    _ctrl.forward();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _close() async {
    if (_closing) return;
    _closing = true;
    await _ctrl.reverse();
    if (mounted) widget.onDismiss();
  }

  void _onHorizontalDragUpdate(DragUpdateDetails details) {
    setState(() => _dragX += details.delta.dx);
  }

  void _onHorizontalDragEnd(DragEndDetails details) {
    final velocity = details.velocity.pixelsPerSecond.dx;
    if (_dragX.abs() > _dismissDistance || velocity.abs() > _dismissVelocity) {
      _close();
    } else {
      setState(() => _dragX = 0);
    }
  }

  @override
  Widget build(BuildContext context) {
    final (color, icon) = switch (widget.type) {
      KammutToastType.success => (AppTheme.success, Icons.check_circle_rounded),
      KammutToastType.error => (AppTheme.error, Icons.error_outline_rounded),
      KammutToastType.info => (AppTheme.accentBright, Icons.info_outline_rounded),
    };

    return SlideTransition(
      position: _slide,
      child: FadeTransition(
        opacity: _ctrl,
        child: Transform.translate(
          offset: Offset(_dragX, 0),
          child: Material(
            color: Colors.transparent,
            elevation: 12,
            shadowColor: Colors.black54,
            borderRadius: BorderRadius.circular(14),
            child: GestureDetector(
              onHorizontalDragUpdate: _onHorizontalDragUpdate,
              onHorizontalDragEnd: _onHorizontalDragEnd,
              onTap: _close,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: AppTheme.card,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: color.withValues(alpha: 0.5)),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Icon(icon, color: color, size: 20),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        widget.message,
                        maxLines: 4,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppTheme.textPrimary,
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          height: 1.35,
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    GestureDetector(
                      onTap: _close,
                      behavior: HitTestBehavior.opaque,
                      child: const Padding(
                        padding: EdgeInsets.all(4),
                        child: Icon(Icons.close_rounded, size: 18, color: AppTheme.textMuted),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Inline form error/success banner (login, etc.)
class KammutInlineAlert extends StatelessWidget {
  const KammutInlineAlert({super.key, required this.message, this.type = KammutToastType.error});

  final String message;
  final KammutToastType type;

  @override
  Widget build(BuildContext context) {
    final color = switch (type) {
      KammutToastType.success => AppTheme.success,
      KammutToastType.error => AppTheme.error,
      KammutToastType.info => AppTheme.accentBright,
    };
    final icon = switch (type) {
      KammutToastType.success => Icons.check_circle_outline_rounded,
      KammutToastType.error => Icons.warning_amber_rounded,
      KammutToastType.info => Icons.info_outline_rounded,
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 18),
          const SizedBox(width: 10),
          Expanded(
            child: Text(message, style: TextStyle(color: color, fontSize: 13, fontWeight: FontWeight.w500)),
          ),
        ],
      ),
    );
  }
}
