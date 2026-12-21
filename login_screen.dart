import 'package:flutter/material.dart';

import '../bank_api.dart';
import 'home_screen.dart';
import 'open_account_screen.dart';
import 'otp_screen.dart';

class LoginScreen extends StatefulWidget {
  final BankApi api;
  const LoginScreen({super.key, required this.api});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _phone = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _continue() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _busy = true);
    final phone = _phone.text.trim();
    try {
      await widget.api.requestOtp(phone);
      if (!mounted) return;
      final ok = await Navigator.of(context).push<bool>(
        MaterialPageRoute(
          builder: (_) => OtpScreen(api: widget.api, phone: phone),
        ),
      );
      if (ok == true && mounted) {
        Navigator.of(context).pushAndRemoveUntil(
          MaterialPageRoute(builder: (_) => HomeScreen(api: widget.api)),
          (_) => false,
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تعذر إرسال الرمز. حاول مرة أخرى.')),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const SizedBox(height: 24),
                CircleAvatar(
                  radius: 32,
                  backgroundColor: scheme.secondary,
                  child: Text('ر', style: TextStyle(fontSize: 28, color: scheme.onSecondary, fontWeight: FontWeight.w800)),
                ),
                const SizedBox(height: 16),
                Text('أهلاً بك في رفيقي', textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineSmall),
                const SizedBox(height: 6),
                const Text('سجّل الدخول برقم هاتفك للمتابعة', textAlign: TextAlign.center),
                const SizedBox(height: 32),
                TextFormField(
                  controller: _phone,
                  keyboardType: TextInputType.phone,
                  textDirection: TextDirection.ltr,
                  autofillHints: const [AutofillHints.telephoneNumber],
                  decoration: const InputDecoration(labelText: 'رقم الهاتف', hintText: '+222 XXXXXXXX'),
                  validator: (v) {
                    final digits = (v ?? '').replaceAll(RegExp(r'[\s+]'), '');
                    if (!RegExp(r'^\d{8,15}$').hasMatch(digits)) return 'أدخل رقم هاتف صحيحاً';
                    return null;
                  },
                ),
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: _busy ? null : _continue,
                  child: _busy
                      ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5))
                      : const Text('متابعة'),
                ),
                const SizedBox(height: 12),
                OutlinedButton(
                  style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(52)),
                  onPressed: _busy
                      ? null
                      : () => Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => OpenAccountScreen(api: widget.api)),
                          ),
                  child: const Text('فتح حساب جديد'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
