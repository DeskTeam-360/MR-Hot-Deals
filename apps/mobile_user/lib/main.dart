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
