import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'app_logger.dart';

class ApiClient {
  ApiClient({this.baseUrl = 'https://buildquant.expertivia.net/api'}) {
    _log.d('created', 'baseUrl=$baseUrl');
  }

  final String baseUrl;
  String? _token;
  bool _initialized = false;

  final _log = AppLogger('Api');
  static const _timeout = Duration(seconds: 30);

  Future<void> init() async {
    if (_initialized) return;
    await loadToken();
    _initialized = true;
    _log.d('init done', 'token=${_token != null ? "set" : "none"}');
  }

  Future<void> loadToken() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString('token');
    _log.d('loadToken', _token != null ? 'found' : 'empty');
  }

  Future<void> saveToken(String token) async {
    _token = token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('token', token);
    _log.d('saveToken', 'saved');
  }

  Future<void> clearToken() async {
    _token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('token');
    _log.d('clearToken');
  }

  static const maxUploadFiles = 16;

  Map<String, String> get _headers => {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'ngrok-skip-browser-warning': 'true',
    if (_token != null) 'Authorization': 'Bearer $_token',
  };

  Map<String, String> get _multipartHeaders => {
    'Accept': 'application/json',
    'ngrok-skip-browser-warning': 'true',
    if (_token != null) 'Authorization': 'Bearer $_token',
  };

  Future<Map<String, dynamic>> post(
    String path,
    Map<String, dynamic> body,
  ) async {
    return _request('POST', path, body: body);
  }

  Future<Map<String, dynamic>> get(
    String path, {
    Map<String, String>? query,
  }) async {
    if (query == null || query.isEmpty) return _request('GET', path);
    final q = Uri(queryParameters: query).query;
    return _request('GET', '$path?$q');
  }

  Future<Map<String, dynamic>> delete(String path) async {
    return _request('DELETE', path);
  }

  Future<Map<String, dynamic>> put(
    String path,
    Map<String, dynamic> body,
  ) async {
    return _request('PUT', path, body: body);
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    await init();
    final uri = Uri.parse('$baseUrl$path');
    _log.d('$method $uri', body);

    try {
      final http.Response res;
      switch (method) {
        case 'POST':
          res = await http
              .post(uri, headers: _headers, body: jsonEncode(body ?? {}))
              .timeout(_timeout);
        case 'PUT':
          res = await http
              .put(uri, headers: _headers, body: jsonEncode(body ?? {}))
              .timeout(_timeout);
        case 'DELETE':
          res = await http.delete(uri, headers: _headers).timeout(_timeout);
        default:
          res = await http.get(uri, headers: _headers).timeout(_timeout);
      }
      _log.d('response ${res.statusCode}', _truncate(res.body));
      return _decode(res);
    } on TimeoutException {
      throw ApiException(
        'Request timed out after ${_timeout.inSeconds}s — is the backend running at $baseUrl?',
      );
    } on SocketException catch (e) {
      throw ApiException('Cannot reach server ($baseUrl): ${e.message}');
    } on HttpException catch (e) {
      throw ApiException('HTTP error: ${e.message}');
    } on FormatException catch (e) {
      throw ApiException('Invalid JSON from server: $e');
    }
  }

  Future<Map<String, dynamic>> uploadFile(
    String projectId,
    String filePath,
    String fileName,
  ) async {
    await init();
    final uri = Uri.parse('$baseUrl/projects/$projectId/upload');
    _log.d('UPLOAD $uri', fileName);

    try {
      final request = http.MultipartRequest('POST', uri);
      request.headers.addAll(_multipartHeaders);
      request.files.add(
        await http.MultipartFile.fromPath('file', filePath, filename: fileName),
      );
      final streamed = await request.send().timeout(const Duration(minutes: 2));
      final res = await http.Response.fromStream(streamed);
      _log.d('upload response ${res.statusCode}', _truncate(res.body));
      return _decode(res);
    } on TimeoutException {
      throw ApiException('Upload timed out — check network and backend');
    } on SocketException catch (e) {
      throw ApiException('Cannot reach server during upload: ${e.message}');
    }
  }

  Future<List<Map<String, dynamic>>> uploadBatch(
    String projectId,
    List<({String path, String name})> files,
  ) async {
    if (files.isEmpty) return [];
    if (files.length > maxUploadFiles) {
      throw ApiException('Maximum $maxUploadFiles files per upload');
    }

    await init();
    final uri = Uri.parse('$baseUrl/projects/$projectId/upload-batch');
    _log.d('UPLOAD BATCH $uri', '${files.length} files');

    try {
      final request = http.MultipartRequest('POST', uri);
      request.headers.addAll(_multipartHeaders);
      for (final f in files) {
        request.files.add(
          await http.MultipartFile.fromPath('files', f.path, filename: f.name),
        );
      }
      final streamed = await request.send().timeout(const Duration(minutes: 5));
      final res = await http.Response.fromStream(streamed);
      _log.d('batch upload response ${res.statusCode}', _truncate(res.body));
      final data = _decode(res);
      return (data['jobs'] as List? ?? []).cast<Map<String, dynamic>>();
    } on TimeoutException {
      throw ApiException('Upload timed out — check network and backend');
    } on SocketException catch (e) {
      throw ApiException('Cannot reach server during upload: ${e.message}');
    }
  }

  Future<Map<String, dynamic>> getJob(String jobId) => get('/jobs/$jobId');

  /// Re-queue a failed vision job for the same uploaded file (no re-upload).
  Future<Map<String, dynamic>> retryVisionJob(String projectId, String jobId) {
    return post('/projects/$projectId/jobs/$jobId/retry', {});
  }

  /// Batch status for many jobs in one request (multi-file uploads).
  Future<List<Map<String, dynamic>>> getJobs(List<String> jobIds) async {
    if (jobIds.isEmpty) return const [];
    final ids = jobIds.where((id) => id.isNotEmpty).take(20).join(',');
    final data = await get('/jobs', query: {'ids': ids});
    final list = data['jobs'];
    if (list is! List) return const [];
    return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<Map<String, dynamic>> updateProject(
    String projectId, {
    required String title,
  }) {
    return put('/projects/$projectId', {'title': title});
  }

  Future<void> deleteProject(String projectId) async {
    await delete('/projects/$projectId');
  }

  Future<Map<String, dynamic>> updateRoom(
    String projectId,
    String planId,
    String roomId, {
    required String name,
  }) {
    return put('/projects/$projectId/plan/$planId/rooms/$roomId', {
      'name': name,
    });
  }

  /// Upload files one-by-one so the UI can show per-file progress; jobs start processing sooner.
  Future<List<Map<String, dynamic>>> uploadFilesSequential(
    String projectId,
    List<({String path, String name})> files, {
    void Function(int index, int total)? onFileStart,
    void Function(int index, int total, Map<String, dynamic> result)?
    onFileDone,
  }) async {
    if (files.isEmpty) return [];
    if (files.length > maxUploadFiles) {
      throw ApiException('Maximum $maxUploadFiles files per upload');
    }

    final results = <Map<String, dynamic>>[];
    for (var i = 0; i < files.length; i++) {
      onFileStart?.call(i + 1, files.length);
      final data = await uploadFile(projectId, files[i].path, files[i].name);
      results.add(data);
      onFileDone?.call(i + 1, files.length, data);
    }
    return results;
  }

  /// Download PDF or Excel export with auth headers (cannot open URL in browser).
  Future<({List<int> bytes, String filename})> downloadExport(
    String projectId,
    String type, {
    String? lang,
  }) async {
    await init();
    final langQs = lang == null || lang.isEmpty ? '' : '?lang=$lang';
    final path = type == 'excel'
        ? '/projects/$projectId/export/excel$langQs'
        : '/projects/$projectId/export/pdf$langQs';
    final uri = Uri.parse('$baseUrl$path');
    _log.d('DOWNLOAD $uri', type);

    try {
      final res = await http
          .get(
            uri,
            headers: {
              ..._multipartHeaders,
              'Accept': type == 'excel'
                  ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                  : 'application/pdf',
            },
          )
          .timeout(const Duration(minutes: 2));

      _log.d(
        'download response ${res.statusCode}',
        '${res.bodyBytes.length} bytes',
      );

      if (res.statusCode >= 400) {
        try {
          final err = jsonDecode(res.body) as Map<String, dynamic>;
          throw ApiException(
            err['error']?.toString() ?? 'Export failed (${res.statusCode})',
          );
        } on ApiException {
          rethrow;
        } catch (_) {
          throw ApiException('Export failed (${res.statusCode})');
        }
      }

      if (res.bodyBytes.isEmpty) {
        throw ApiException('Export returned empty file');
      }

      if (type == 'excel' && res.bodyBytes.length >= 2) {
        final isZip = res.bodyBytes[0] == 0x50 && res.bodyBytes[1] == 0x4B;
        if (!isZip) {
          throw ApiException('Server did not return a valid Excel file');
        }
      }

      final ext = type == 'excel' ? 'xlsx' : 'pdf';
      return (bytes: res.bodyBytes, filename: 'boq-$projectId.$ext');
    } on TimeoutException {
      throw ApiException('Export timed out — PDF generation may take a moment');
    } on SocketException catch (e) {
      throw ApiException('Cannot reach server during export: ${e.message}');
    }
  }

  Map<String, dynamic> _decode(http.Response res) {
    final raw = res.body.isEmpty ? '{}' : res.body;
    Object? parsed;
    try {
      parsed = jsonDecode(raw);
    } catch (_) {
      throw ApiException(
        'Server returned non-JSON (${res.statusCode}): ${_truncate(raw)}',
      );
    }

    if (parsed is! Map<String, dynamic>) {
      throw ApiException('Unexpected response shape (${res.statusCode})');
    }

    if (res.statusCode >= 400) {
      final message =
          parsed['error']?.toString() ?? 'Request failed (${res.statusCode})';
      _log.e('${res.statusCode}', message);
      throw ApiException(message);
    }
    return parsed;
  }

  String _truncate(String s, [int max = 200]) =>
      s.length <= max ? s : '${s.substring(0, max)}…';

  String exportPdfUrl(String projectId) =>
      '$baseUrl/projects/$projectId/export/pdf';
  String exportExcelUrl(String projectId) =>
      '$baseUrl/projects/$projectId/export/excel';
}

class ApiException implements Exception {
  ApiException(this.message);
  final String message;
  @override
  String toString() => message;
}
