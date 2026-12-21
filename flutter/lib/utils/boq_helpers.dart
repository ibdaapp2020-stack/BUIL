import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

String boqEmoji(String description) {
  final d = description.toLowerCase();
  if (d.contains('בטון') || d.contains('concrete')) return '🏗️';
  if (d.contains('בלוק') || d.contains('block')) return '🧱';
  if (d.contains('ברזל') || d.contains('פלד') || d.contains('steel') || d.contains('iron')) return '⚙️';
  if (d.contains('ריצוף') || d.contains('tile') || d.contains('אריח') || d.contains('חיפוי')) return '🔳';
  if (d.contains('צבע') || d.contains('paint')) return '🎨';
  if (d.contains('טיח') || d.contains('plaster') || d.contains('gypsum')) return '🪣';
  if (d.contains('איטום') || d.contains('waterproof')) return '🛡️';
  if (d.contains('קורה') || d.contains('beam')) return '📐';
  if (d.contains('דלת') || d.contains('door')) return '🚪';
  return '📋';
}

String boqCategory(String description) {
  final d = description.toLowerCase();
  if (d.contains('בטון') || d.contains('concrete')) return 'concrete';
  if (d.contains('בלוק') || d.contains('block')) return 'blocks';
  if (d.contains('ברזל') || d.contains('פלד') || d.contains('steel')) return 'steel';
  if (d.contains('ריצוף') || d.contains('tile') || d.contains('אריח') || d.contains('חיפוי')) return 'tiles';
  return 'all';
}

Color accuracyColor(double score) {
  if (score >= 85) return AppTheme.success;
  if (score >= 70) return AppTheme.accentBright;
  return AppTheme.warning;
}

/// Prefer API-localized [description], fall back to Hebrew field.
String boqLineDescription(Map<String, dynamic> item) {
  final localized = item['description']?.toString();
  if (localized != null && localized.isNotEmpty) return localized;
  return item['descriptionHe']?.toString() ?? '';
}

/// Confidence estimate: area-based items higher; wall-estimated items lower.
double boqAccuracyScore(String description) {
  final d = description.toLowerCase();
  if (d.contains('בטון') ||
      d.contains('concrete') ||
      d.contains('ריצוף') ||
      d.contains('floor tile') ||
      d.contains('אריח')) {
    return 92;
  }
  if (d.contains('דלת') || d.contains('door')) return 78;
  if (d.contains('בלוק') ||
      d.contains('block') ||
      d.contains('צבע') ||
      d.contains('paint') ||
      d.contains('טיח') ||
      d.contains('plaster') ||
      d.contains('גבס') ||
      d.contains('gypsum')) {
    return 84;
  }
  if (d.contains('פלד') || d.contains('ברזל') || d.contains('steel') || d.contains('ממ"ד') || d.contains('mamad')) {
    return 86;
  }
  return 88;
}

Color roomColor(String? name, String? type) {
  final n = (name ?? type ?? '').toLowerCase();
  if (n.contains('ממ"ד') || n.contains('mamad')) return const Color(0xFFB91C1C);
  if (n.contains('שינה') || n.contains('הורים') || n.contains('bed')) return AppTheme.purple;
  if (n.contains('מק') || n.contains('רחצה') || n.contains('bath')) return AppTheme.cyan;
  if (n.contains('מרפסת') || n.contains('balcon')) return AppTheme.green;
  if (n.contains('שירות') || n.contains('service')) return AppTheme.orange;
  if (n.contains('מעבר') || n.contains('hall')) return const Color(0xFF0D9488);
  if (type == 'room') return AppTheme.purple;
  return AppTheme.accent;
}

String formatQty(num? v) {
  if (v == null) return '—';
  final d = v.toDouble();
  if (d == d.roundToDouble()) return d.toInt().toString().replaceAllMapped(
        RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
        (m) => '${m[1]},',
      );
  return d.toStringAsFixed(2);
}
