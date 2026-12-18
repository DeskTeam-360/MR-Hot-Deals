import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_models/shared_models.dart';

/// Registers this device for merchant notifications (users/{uid}.merchantFcmTokens).
abstract final class Push {
  static Future<void> register() => _update((token) => FieldValue.arrayUnion([token]), ask: true);

  /// Call before signing out, so the next person on this phone does not get this store's alerts.
  static Future<void> unregister() => _update((token) => FieldValue.arrayRemove([token]));

  static Future<void> _update(FieldValue Function(String) change, {bool ask = false}) async {
    try {
      final uid = FirebaseAuth.instance.currentUser?.uid;
      if (uid == null) return;
      if (ask) await FirebaseMessaging.instance.requestPermission();
      // FCM's register()/onRegistered gives an installation ID, and firebase-admin cannot send to
      // those yet (only to FCM tokens). Keep getToken until the server can; then switch both together.
      // ignore: deprecated_member_use
      final token = await FirebaseMessaging.instance.getToken().timeout(const Duration(seconds: 8));
      if (token == null) return;
      await FirebaseFirestore.instance
          .collection(Col.users)
          .doc(uid)
          .set({'merchantFcmTokens': change(token)}, SetOptions(merge: true)).timeout(const Duration(seconds: 8));
    } catch (e) {
      debugPrint('Push not available: $e');
    }
  }
}
