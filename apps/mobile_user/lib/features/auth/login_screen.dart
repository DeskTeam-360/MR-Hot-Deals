import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../../data/providers.dart' as data;
import '../../widgets/brand_header.dart';

/// Email sign-in / sign-up. Google and Apple sign-in still need provider setup.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _create = false;
  bool _busy = false;
  bool _showPassword = false;
  String? _message;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      final auth = FirebaseAuth.instance;
      final email = _email.text.trim();
      final name = _name.text.trim();
      final cred = _create
          ? await auth.createUserWithEmailAndPassword(email: email, password: _password.text)
          : await auth.signInWithEmailAndPassword(email: email, password: _password.text);
      if (_create && name.isNotEmpty) await cred.user!.updateDisplayName(name);
      await data.Actions.ensureProfile(cred.user!, name: _create ? name : null);
      if (mounted) Navigator.of(context).pop();
    } on FirebaseAuthException catch (e) {
      setState(() => _message = e.message ?? 'Sign-in failed.');
    } catch (_) {
      setState(() => _message = 'Something went wrong. Please try again.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _reset() async {
    final email = _email.text.trim();
    if (!email.contains('@')) {
      setState(() => _message = 'Enter your email first.');
      return;
    }
    try {
      await FirebaseAuth.instance.sendPasswordResetEmail(email: email);
      setState(() => _message = 'If that account exists, a reset link is on its way.');
    } on FirebaseAuthException catch (e) {
      setState(() => _message = e.message);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const BrandBar(),
        body: Form(
          key: _form,
          child: ListView(padding: const EdgeInsets.all(24), children: [
            Text(_create ? 'Create your account' : 'Welcome back',
                style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
            const SizedBox(height: 16),
            if (_create)
              TextFormField(controller: _name, decoration: const InputDecoration(labelText: 'Name'), textInputAction: TextInputAction.next),
            TextFormField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              autocorrect: false,
              textInputAction: TextInputAction.next,
              decoration: const InputDecoration(labelText: 'Email'),
              validator: (v) => (v ?? '').contains('@') ? null : 'Enter a valid email',
            ),
            TextFormField(
              controller: _password,
              obscureText: !_showPassword,
              decoration: InputDecoration(
                labelText: 'Password',
                suffixIcon: IconButton(
                  tooltip: _showPassword ? 'Hide password' : 'Show password',
                  icon: Icon(_showPassword ? Icons.visibility_off : Icons.visibility),
                  onPressed: () => setState(() => _showPassword = !_showPassword),
                ),
              ),
              validator: (v) => (v ?? '').length >= 6 ? null : 'At least 6 characters',
              onFieldSubmitted: (_) => _submit(),
            ),
            const SizedBox(height: 24),
            FilledButton(onPressed: _busy ? null : _submit, child: Text(_busy ? 'Please wait…' : _create ? 'Create account' : 'Sign in')),
            if (_message != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_message!, textAlign: TextAlign.center)),
            TextButton(onPressed: () => setState(() => _create = !_create), child: Text(_create ? 'I already have an account' : 'Create an account')),
            if (!_create) TextButton(onPressed: _reset, child: const Text('Forgot password?')),
          ]),
        ),
      );
}
