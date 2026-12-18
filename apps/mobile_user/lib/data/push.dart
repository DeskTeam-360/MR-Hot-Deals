import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_models/shared_models.dart';

import '../core/router.dart';

/// Push registration. Topics match the web admin: "all" and `area_<id>`.
/// iOS additionally needs an APNs key uploaded to Firebase.
class Push {
  static String? _areaId;
  static bool _alerts = true;
  static final _subscribed = <String>{};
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
      await _apply();
      FirebaseAuth.instance.authStateChanges().listen((user) async {
        if (user == null) return;
        final profile = await FirebaseFirestore.instance.collection(Col.users).doc(user.uid).get();
        await setAlerts(profile.data()?['dealAlerts'] != false);
        // FCM's register()/onRegistered gives an installation ID, and firebase-admin cannot send to
        // those yet (only to FCM tokens). Keep getToken until the server can; then switch both together.
        // ignore: deprecated_member_use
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
    _areaId = areaId;
    await _apply();
  }

  /// Deal alerts off = unsubscribe from the broadcast topics ("all" and the area).
  static Future<void> setAlerts(bool on) async {
    _alerts = on;
    await _apply();
  }

  static Future<void> _apply() async {
    if (!_supported) return;
    try {
      final messaging = FirebaseMessaging.instance;
      final want = {if (_alerts) 'all', if (_alerts && _areaId != null) 'area_$_areaId'};
      for (final t in _subscribed.difference(want)) {
        await messaging.unsubscribeFromTopic(t);
      }
      for (final t in want.difference(_subscribed)) {
        await messaging.subscribeToTopic(t);
      }
      _subscribed
        ..clear()
        ..addAll(want);
    } catch (e) {
      debugPrint('Push topic failed: $e');
    }
  }
}
