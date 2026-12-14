import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class AppTheme {
  static const background = Color(0xFF0A1128);
  static const surface = Color(0xFF0D1726);
  static const surfaceElevated = Color(0xFF112240);
  static const card = Color(0xFF131F38);
  static const cardBorder = Color(0xFF1E3A5F);

  static const primary = Color(0xFF007AFF);
  static const accent = Color(0xFF007AFF);
  static const accentBright = Color(0xFF4A9EFF);
  static const accentGlow = Color(0xFF38BDF8);

  static const green = Color(0xFF2ECC71);
  static const greenDark = Color(0xFF27AE60);
  static const gold = Color(0xFFFBBF24);
  static const pink = Color(0xFFEC4899);
  static const purple = Color(0xFFA78BFA);
  static const cyan = Color(0xFF22D3EE);
  static const orange = Color(0xFFF97316);

  static const textPrimary = Color(0xFFF1F5F9);
  static const textSecondary = Color(0xFFCBD5E1);
  static const textMuted = Color(0xFF94A3B8);

  static const success = Color(0xFF34D399);
  static const warning = Color(0xFFFBBF24);
  static const error = Color(0xFFF87171);

  static const _radius = 14.0;

  static ThemeData dark() {
    final scheme = ColorScheme.dark(
      brightness: Brightness.dark,
      primary: accent,
      onPrimary: Colors.white,
      secondary: accentBright,
      surface: surface,
      onSurface: textPrimary,
      error: error,
      outline: cardBorder,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
      scaffoldBackgroundColor: background,
      dividerColor: cardBorder,
      appBarTheme: const AppBarTheme(
        backgroundColor: background,
        foregroundColor: textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        systemOverlayStyle: SystemUiOverlayStyle(
          statusBarColor: Colors.transparent,
          statusBarIconBrightness: Brightness.light,
          systemNavigationBarColor: background,
          systemNavigationBarIconBrightness: Brightness.light,
        ),
      ),
      cardTheme: CardThemeData(
        color: card,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: cardBorder, width: 1),
        ),
        margin: EdgeInsets.zero,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surfaceElevated,
        labelStyle: const TextStyle(color: textMuted),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(_radius)),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(_radius),
          borderSide: const BorderSide(color: cardBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(_radius),
          borderSide: const BorderSide(color: accent, width: 1.5),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: accent,
          foregroundColor: Colors.white,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(_radius)),
        ),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: accentBright,
        linearTrackColor: cardBorder,
      ),
      textTheme: const TextTheme(
        headlineSmall: TextStyle(color: textPrimary, fontWeight: FontWeight.w800),
        titleLarge: TextStyle(color: textPrimary, fontWeight: FontWeight.w700),
        titleMedium: TextStyle(color: textPrimary, fontWeight: FontWeight.w600),
        bodyLarge: TextStyle(color: textSecondary),
        bodyMedium: TextStyle(color: textSecondary),
        bodySmall: TextStyle(color: textMuted),
      ),
    );
  }
}
