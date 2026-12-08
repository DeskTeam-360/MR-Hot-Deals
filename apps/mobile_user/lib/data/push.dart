import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_models/shared_models.dart';

/// Push registration. Topics match the web admin: "all" and `area_<id>`.
/// iOS additionally needs an APNs key uploaded to Firebase.
class Push {
  static String? _areaTopic;
  static bool get _supported => !kIsWeb;

  static Future<void> init() async {
    if (!_supported) return;
    try {
      final messaging = FirebaseMessaging.instance;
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
