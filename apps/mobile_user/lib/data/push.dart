import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_models/shared_models.dart';

import '../core/router.dart';

/// Push registration. Topics match the web admin: "all" and `area_<id>`.
/// iOS additionally needs an APNs key uploaded to Firebase.
class Push {
  static String? _areaTopic;
  static bool get _supported => !kIsWeb;

  static Future<void> init() async {
    if (!_supported) return;
    try {
      final messaging = FirebaseMessaging.instance;
      // Taps: while the app is in the background, and the tap that launched it.
      FirebaseMessaging.onMessageOpenedApp.listen(_open);
      final launch = await messaging.getInitialMessage();
      if (launch != null) _open(launch);
      await messaging.requestPermission();
      await messaging.subscribeToTopic('all');
      FirebaseAuth.instance.authStateChanges().listen((user) async {
        if (user == null) return;
        final token = await messaging.getToken();
        if (token == null) return;
        await FirebaseFirestore.instance.collection(Col.users).doc(user.uid).set(
            {'fcmTokens': FieldValue.arrayUnion([token])}, SetOptions(merge: true));
      });
    } catch (e) {
      debugPrint('Push not available: $e');
    }
  }

  /// Opens the deal (or store) the notification points at.
  static void _open(RemoteMessage message) {
    final path = pathFor(message.data);
    if (path != null) appRouter.push(path);
  }

  @visibleForTesting
  static String? pathFor(Map<String, dynamic> data) {
    for (final (key, route) in [('couponId', 'deal'), ('storeId', 'store')]) {
      final id = data[key];
      if (id is String && id.isNotEmpty) return '/$route/${Uri.encodeComponent(id)}';
    }
    return null;
  }

  static Future<void> setArea(String? areaId) async {
    if (!_supported) return;
    try {
      final messaging = FirebaseMessaging.instance;
      if (_areaTopic != null) await messaging.unsubscribeFromTopic(_areaTopic!);
      _areaTopic = areaId == null ? null : 'area_$areaId';
      if (_areaTopic != null) await messaging.subscribeToTopic(_areaTopic!);
    } catch (e) {
      debugPrint('Push topic failed: $e');
    }
  }
}
