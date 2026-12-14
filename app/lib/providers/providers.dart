import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/api_client.dart';

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient());

final authTokenProvider = StateProvider<String?>((ref) => null);

final currentUserProvider = StateProvider<Map<String, dynamic>?>((ref) => null);
