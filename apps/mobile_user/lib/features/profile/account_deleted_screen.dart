import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../widgets/brand_header.dart';

/// Shown after the account has been removed.
class AccountDeletedScreen extends StatelessWidget {
  const AccountDeletedScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Container(
          width: double.infinity,
          decoration: const BoxDecoration(
            gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [AppColors.red, Color(0xFFE5481F)]),
          ),
          padding: EdgeInsets.fromLTRB(24, MediaQuery.paddingOf(context).top + 24, 24, 24),
          child: Column(children: [
            const Spacer(flex: 2),
            const Wordmark(size: 48),
            const SizedBox(height: 28),
            const Text('Your account has been deleted', textAlign: TextAlign.center, style: TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            const Text('We\u2019ve removed your profile, saved deals and savings history. You can start a new membership any time.',
                textAlign: TextAlign.center, style: TextStyle(color: Colors.white70)),
            const Spacer(flex: 3),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: () => context.go('/login'),
                style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: AppColors.red, minimumSize: const Size(0, 52)),
                child: const Text('Start a new membership'),
              ),
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: () => context.go('/home'),
                style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: Colors.white54), minimumSize: const Size(0, 52)),
                child: const Text('Browse deals'),
              ),
            ),
          ]),
        ),
      );
}
