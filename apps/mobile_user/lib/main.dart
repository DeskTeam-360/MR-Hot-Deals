import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/router.dart';
import 'core/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    // TODO: run `flutterfire configure` and pass DefaultFirebaseOptions.currentPlatform.
    await Firebase.initializeApp();
  } catch (e) {
    debugPrint('Firebase not configured yet, running on mock data: $e');
  }
  runApp(const ProviderScope(child: MrHotDealsApp()));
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
