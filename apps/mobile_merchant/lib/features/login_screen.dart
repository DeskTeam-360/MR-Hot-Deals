import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'location_picker_screen.dart';

/// Staff sign-in. Accounts are created by the store owner / admin; the user
/// must carry the `merchant_owner` or `merchant_staff` custom claim.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _signIn() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final cred = await FirebaseAuth.instance.signInWithEmailAndPassword(
          email: _email.text.trim(), password: _password.text);
      final claims = (await cred.user!.getIdTokenResult()).claims ?? {};
      final role = claims['role'];
      if (role != 'merchant_owner' && role != 'merchant_staff') {
        await FirebaseAuth.instance.signOut();
        throw Exception('This account is not a merchant account.');
      }
      if (!mounted) return;
      Navigator.of(context).pushReplacement(MaterialPageRoute(
          builder: (_) =>
              LocationPickerScreen(storeId: claims['storeId'] as String)));
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Merchant Sign In')),
        body: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            TextField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Email')),
            TextField(
                controller: _password,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Password')),
            const SizedBox(height: 24),
            FilledButton(
                onPressed: _busy ? null : _signIn,
                child: Text(_busy ? 'Signing in…' : 'Sign In')),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text(_error!, style: const TextStyle(color: Colors.red)),
              ),
          ],
        ),
      );
}
