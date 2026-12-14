import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart' show Color, ThemeMode;
import 'package:flutter_stripe/flutter_stripe.dart';

/// Card payments through Stripe's PaymentSheet (Android / iOS only).
///
/// The publishable key is public and is passed at build time:
/// `--dart-define=STRIPE_PK=pk_test_...`
class Payments {
  static const _publishableKey = String.fromEnvironment('STRIPE_PK');

  static bool get available => !kIsWeb && _publishableKey.isNotEmpty;

  static void init() {
    if (available) Stripe.publishableKey = _publishableKey;
  }

  /// Opens the card sheet for a paid deal. Returns true when the payment went
  /// through, false when the buyer closed the sheet. The coupon is added to the
  /// wallet by the server once Stripe confirms the payment.
  static Future<bool> pay(String couponId) async {
    final res = await FirebaseFunctions.instance.httpsCallable('createPaymentIntent').call({'couponId': couponId});
    return _present(Map<String, dynamic>.from(res.data as Map));
  }

  /// Starts a membership ('monthly' or 'yearly'). The server activates it once Stripe confirms the payment.
  static Future<bool> subscribe(String plan) async {
    final res = await FirebaseFunctions.instance.httpsCallable('createSubscription').call({'plan': plan});
    return _present(Map<String, dynamic>.from(res.data as Map));
  }

  /// Joins one of a store's plans.
  static Future<bool> joinStore(String storeId, String planId) async {
    final res = await FirebaseFunctions.instance.httpsCallable('createStoreSubscription').call({'storeId': storeId, 'planId': planId});
    return _present(Map<String, dynamic>.from(res.data as Map));
  }

  /// Saves a new card to the buyer's account without charging it. True when saved.
  static Future<bool> addCard() async {
    final res = await FirebaseFunctions.instance.httpsCallable('createSetupIntent').call();
    final d = Map<String, dynamic>.from(res.data as Map);
    await Stripe.instance.initPaymentSheet(
      paymentSheetParameters: SetupPaymentSheetParameters(
        setupIntentClientSecret: d['clientSecret'] as String,
        customerId: d['customerId'] as String,
        customerEphemeralKeySecret: d['ephemeralKey'] as String,
        merchantDisplayName: 'Mr. Hot Deals',
        style: ThemeMode.light,
        appearance: const PaymentSheetAppearance(colors: PaymentSheetAppearanceColors(primary: Color(0xFFD62839))),
      ),
    );
    try {
      await Stripe.instance.presentPaymentSheet();
      return true;
    } on StripeException catch (e) {
      if (e.error.code == FailureCode.Canceled) return false;
      throw PaymentFailed(e.error.localizedMessage ?? 'Could not save the card.');
    }
  }

  static Future<bool> _present(Map<String, dynamic> d) async {
    await Stripe.instance.initPaymentSheet(
      paymentSheetParameters: SetupPaymentSheetParameters(
        paymentIntentClientSecret: d['clientSecret'] as String,
        customerId: d['customerId'] as String,
        customerEphemeralKeySecret: d['ephemeralKey'] as String,
        merchantDisplayName: 'Mr. Hot Deals',
        style: ThemeMode.light,
        appearance: const PaymentSheetAppearance(colors: PaymentSheetAppearanceColors(primary: Color(0xFFD62839))),
      ),
    );
    try {
      await Stripe.instance.presentPaymentSheet();
      return true;
    } on StripeException catch (e) {
      if (e.error.code == FailureCode.Canceled) return false;
      throw PaymentFailed(e.error.localizedMessage ?? 'Payment failed.');
    }
  }
}

class PaymentFailed implements Exception {
  PaymentFailed(this.message);
  final String message;
}
