import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/services.dart';

/// Sound plus vibration, so a busy cashier knows the result without reading the screen.
Future<void> redeemFeedback(bool ok) async {
  try {
    if (ok) {
      await HapticFeedback.mediumImpact();
    } else {
      await HapticFeedback.vibrate();
    }
    await AudioPlayer().play(AssetSource(ok ? 'sounds/success.wav' : 'sounds/error.wav'));
  } catch (_) {
    // Feedback is a nicety; never let it break a redemption.
  }
}
