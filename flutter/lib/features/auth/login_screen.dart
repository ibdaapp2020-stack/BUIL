import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kammut_ai/l10n/app_localizations.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../providers/providers.dart';
import '../../services/api_client.dart';
import '../../services/app_logger.dart';
import '../../theme/app_theme.dart';
import '../../widgets/kammut_card.dart';
import '../../widgets/kammut_toast.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _log = AppLogger('Login');
  final _email = TextEditingController(text: 'u@test.com');
  final _password = TextEditingController(text: 'P@ssw0rd');
  final _name = TextEditingController(text: 'Test User');
  bool _registerMode = false;
  bool _loading = false;
  bool _bootstrapping = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    _log.d('bootstrap start');
    final api = ref.read(apiClientProvider);
    try {
      await api.init();
      final prefs = await SharedPreferences.getInstance();
      final savedToken = prefs.getString('token');
      if (savedToken == null) {
        _log.d('no saved token');
        return;
      }
      _log.d('validating saved token');
      final user = await api.get('/auth/me');
      ref.read(authTokenProvider.notifier).state = savedToken;
      ref.read(currentUserProvider.notifier).state = user;
      _log.d('session restored', user['email']);
      if (mounted) Navigator.pushReplacementNamed(context, '/projects');
    } catch (e, st) {
      _log.e('bootstrap failed — show login', e, st);
    } finally {
      if (mounted) setState(() => _bootstrapping = false);
    }
  }

  Future<void> _submit() async {
    final l10n = AppLocalizations.of(context)!;
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = ref.read(apiClientProvider);
    try {
      _log.d('submit', _registerMode ? 'register' : 'login');
      final data = _registerMode
          ? await api.post('/auth/register', {
              'name': _name.text,
              'email': _email.text,
              'password': _password.text,
            })
          : await api.post('/auth/login', {
              'email': _email.text,
              'password': _password.text,
            });
      await api.saveToken(data['token'] as String);
      ref.read(authTokenProvider.notifier).state = data['token'] as String;
      ref.read(currentUserProvider.notifier).state = data['user'] as Map<String, dynamic>;
      _log.d('auth success');
      if (mounted) {
        KammutToast.success(context, _registerMode ? l10n.registerSuccess : l10n.loginSuccess);
        Navigator.pushReplacementNamed(context, '/projects');
      }
    } catch (e, st) {
      _log.e('auth failed', e, st);
      setState(() => _error = e is ApiException ? e.message : e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    if (_bootstrapping) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const SizedBox(height: 24),
                  Icon(Icons.architecture_rounded, size: 56, color: AppTheme.accentBright),
                  const SizedBox(height: 12),
                  Text(
                    l10n.appTitle,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                          fontWeight: FontWeight.w800,
                          color: AppTheme.textPrimary,
                        ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    l10n.loginTagline,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                  const SizedBox(height: 32),
                  KammutCard(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          _registerMode ? l10n.register : l10n.login,
                          style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 20),
                        if (_registerMode)
                          TextField(
                            controller: _name,
                            decoration: InputDecoration(labelText: l10n.name, prefixIcon: const Icon(Icons.person_outline)),
                          ),
                        if (_registerMode) const SizedBox(height: 12),
                        TextField(
                          controller: _email,
                          keyboardType: TextInputType.emailAddress,
                          decoration: InputDecoration(labelText: l10n.email, prefixIcon: const Icon(Icons.email_outlined)),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _password,
                          obscureText: true,
                          decoration: InputDecoration(labelText: l10n.password, prefixIcon: const Icon(Icons.lock_outline)),
                        ),
                        if (_error != null) ...[
                          const SizedBox(height: 12),
                          KammutInlineAlert(message: _error!),
                        ],
                        const SizedBox(height: 20),
                        FilledButton(
                          onPressed: _loading ? null : _submit,
                          child: _loading
                              ? const SizedBox(
                                  height: 22,
                                  width: 22,
                                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                                )
                              : Text(_registerMode ? l10n.register : l10n.login),
                        ),
                        TextButton(
                          onPressed: () => setState(() => _registerMode = !_registerMode),
                          child: Text(_registerMode ? l10n.haveAccount : l10n.createAccount),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
