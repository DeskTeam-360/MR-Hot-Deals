import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

import 'features/login_screen.dart';

const brandRed = Color(0xFFD7092B);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    // TODO: `flutterfire configure` -> DefaultFirebaseOptions.currentPlatform
    await Firebase.initializeApp();
  } catch (e) {
    debugPrint('Firebase not configured yet: $e');
  }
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
        home: const LoginScreen(),
      );
}
