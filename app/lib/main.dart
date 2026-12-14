import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'services/app_logger.dart';
import 'app.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  AppLogger('App').d('starting Kammut AI');
  runApp(const ProviderScope(child: KammutApp()));
}
