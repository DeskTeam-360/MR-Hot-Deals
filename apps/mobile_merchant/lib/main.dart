import 'package:flutter/material.dart';

import 'features/auth_gate.dart';
import 'firebase_options.dart';

const brandRed = Color(0xFFDC1F3E);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initFirebase();
  runApp(const MerchantApp());
}

class MerchantApp extends StatelessWidget {
  const MerchantApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Mr. Hot Deals Merchant',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: brandRed, primary: brandRed),
          appBarTheme: const AppBarTheme(
              backgroundColor: brandRed, foregroundColor: Colors.white),
          filledButtonTheme: FilledButtonThemeData(
            style: FilledButton.styleFrom(
                minimumSize: const Size.fromHeight(48),
                shape: const StadiumBorder()),
          ),
        ),
        home: const AuthGate(),
      );
}
