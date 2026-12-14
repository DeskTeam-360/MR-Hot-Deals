import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/router.dart';
import 'core/theme.dart';
import 'data/payments.dart';
import 'data/push.dart';
import 'firebase_options.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initFirebase();
  Push.init();
  Payments.init();
  trackVisits();
  runApp(const ProviderScope(child: MrHotDealsApp()));
}

/// Tells the server this account used the app today (it counts each account once a day).
void trackVisits() {
  void ping() {
    if (FirebaseAuth.instance.currentUser == null) return;
    FirebaseFunctions.instance.httpsCallable('trackVisit').call().ignore();
  }

  FirebaseAuth.instance.authStateChanges().listen((_) => ping());
  // The app can stay open in the background for days.
  AppLifecycleListener(onResume: ping);
}

class MrHotDealsApp extends StatelessWidget {
  const MrHotDealsApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp.router(
        title: 'Mr. Hot Deals',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light,
        routerConfig: appRouter,
      );
}
