// Client configuration for project mr-hot-deals (public by design; data is
// protected by security rules).
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

/// `flutter run --dart-define=EMULATOR_HOST=10.0.2.2` uses local emulators
/// (10.0.2.2 from an Android emulator, 127.0.0.1 elsewhere).
const _emulatorHost = String.fromEnvironment('EMULATOR_HOST');

Future<void> initFirebase() async {
  final options = _emulatorHost.isNotEmpty
      ? DefaultFirebaseOptions.emulator
      : DefaultFirebaseOptions.currentPlatform;
  await Firebase.initializeApp(options: options);
  if (_emulatorHost.isNotEmpty) {
    await FirebaseAuth.instance.useAuthEmulator(_emulatorHost, 9099);
    FirebaseFirestore.instance.useFirestoreEmulator(_emulatorHost, 8080);
    FirebaseFunctions.instance.useFunctionsEmulator(_emulatorHost, 5001);
  }
}

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    return defaultTargetPlatform == TargetPlatform.iOS ? ios : android;
  }

  static const android = FirebaseOptions(
    apiKey: 'AIzaSyAVqyEEnB5j_PMW5ha5TiNKNFIwYLDFGzA',
    appId: '1:749492069786:android:f35b2bc05a1a8b41e48623',
    messagingSenderId: '749492069786',
    projectId: 'mr-hot-deals',
    storageBucket: 'mr-hot-deals.firebasestorage.app',
  );

  static const ios = FirebaseOptions(
    apiKey: 'AIzaSyC6T4yVvC0K5GGOal0ryAAlqdhjFRAjTwY',
    appId: '1:749492069786:ios:58afb951a7e532c3e48623',
    messagingSenderId: '749492069786',
    projectId: 'mr-hot-deals',
    storageBucket: 'mr-hot-deals.firebasestorage.app',
    iosBundleId: 'com.mrhotdeals.merchant',
  );

  static const web = FirebaseOptions(
    apiKey: 'AIzaSyB78Ae0W2w5E8Qy7GKrJbKeHhL4UsKmyyQ',
    appId: '1:749492069786:web:7034ffa4bd1a354be48623',
    messagingSenderId: '749492069786',
    projectId: 'mr-hot-deals',
    storageBucket: 'mr-hot-deals.firebasestorage.app',
    authDomain: 'mr-hot-deals.firebaseapp.com',
  );

  static const emulator = FirebaseOptions(
    apiKey: 'AIzaSyEMULATORONLYxxxxxxxxxxxxxxxxxxxxx', // dummy, emulator only
    appId: '1:1:android:1',
    messagingSenderId: '1',
    projectId: 'demo-mrhotdeals',
  );
}
