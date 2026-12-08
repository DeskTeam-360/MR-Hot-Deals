import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'location_picker_screen.dart';
import 'login_screen.dart';

/// Keeps staff signed in between launches and routes by their role claim.
class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  Future<String?> _storeId(User user) async {
    final claims = (await user.getIdTokenResult()).claims ?? {};
    final role = claims['role'];
    return role == 'merchant_owner' || role == 'merchant_staff' ? claims['storeId'] as String? : null;
  }

  @override
  Widget build(BuildContext context) => StreamBuilder<User?>(
        stream: FirebaseAuth.instance.authStateChanges(),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Scaffold(body: Center(child: CircularProgressIndicator()));
          }
          final user = snapshot.data;
          if (user == null) return const LoginScreen();
          return FutureBuilder<String?>(
            key: ValueKey(user.uid),
            future: _storeId(user),
            builder: (context, claims) {
              if (claims.connectionState != ConnectionState.done) {
                return const Scaffold(body: Center(child: CircularProgressIndicator()));
              }
              if (claims.data == null) return const _NotMerchant();
              return LocationPickerScreen(storeId: claims.data!);
            },
          );
        },
      );
}

class _NotMerchant extends StatelessWidget {
  const _NotMerchant();

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              const Text('This account is not a merchant account.', textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton(onPressed: () => FirebaseAuth.instance.signOut(), child: const Text('Sign out')),
            ]),
          ),
        ),
      );
}
