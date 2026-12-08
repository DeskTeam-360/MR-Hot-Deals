import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../core/theme.dart';
import '../../widgets/brand_header.dart';

/// Shows a short-lived signed QR the merchant app scans.
///
/// Flow: callable `createRedeemToken({userCouponId})` -> { token, code, expiresAt }.
/// The token is refreshed before expiry so screenshots can't be reused.
/// TODO: listen to userCoupons/{id} and show a success state when its
/// status flips to `redeemed` after the staff confirms.
class RedeemQrScreen extends StatefulWidget {
  const RedeemQrScreen({super.key, required this.userCouponId});
  final String userCouponId;

  @override
  State<RedeemQrScreen> createState() => _RedeemQrScreenState();
}

class _RedeemQrScreenState extends State<RedeemQrScreen> {
  static const _ttl = Duration(seconds: 60);
  String? _token;
  String? _code;
  DateTime _expiresAt = DateTime.now();
  Timer? _tick;
  String? _error;

  @override
  void initState() {
    super.initState();
    _refresh();
    _tick = Timer.periodic(const Duration(seconds: 1), (_) {
      if (DateTime.now().isAfter(_expiresAt.subtract(const Duration(seconds: 5)))) {
        _refresh();
      }
      setState(() {});
    });
  }

  @override
  void dispose() {
    _tick?.cancel();
    super.dispose();
  }

  Future<void> _refresh() async {
    _expiresAt = DateTime.now().add(_ttl); // avoid re-entry while awaiting
    try {
      final res = await FirebaseFunctions.instance
          .httpsCallable('createRedeemToken')
          .call({'userCouponId': widget.userCouponId});
      final data = Map<String, dynamic>.from(res.data as Map);
      setState(() {
        _token = data['token'] as String;
        _code = data['code'] as String;
        _expiresAt = DateTime.fromMillisecondsSinceEpoch(data['expiresAt'] as int);
        _error = null;
      });
    } catch (e) {
      // Firebase not configured yet: show a demo token so the UI is testable.
      setState(() {
        _token = 'demo:${widget.userCouponId}:${DateTime.now().millisecondsSinceEpoch}';
        _code = '000000';
        _error = 'Demo mode (functions unavailable)';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final left = _expiresAt.difference(DateTime.now()).inSeconds.clamp(0, 60);
    return Scaffold(
      appBar: const BrandBar(),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Text('Show this to the staff',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
            const SizedBox(height: 16),
            if (_token != null)
              QrImageView(data: _token!, size: 240)
            else
              const SizedBox(
                  height: 240, child: Center(child: CircularProgressIndicator())),
            const SizedBox(height: 12),
            Text('Code: ${_code ?? '------'}',
                style: const TextStyle(
                    fontSize: 22, letterSpacing: 4, fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            Text('Refreshes in ${left}s',
                style: const TextStyle(color: AppColors.muted)),
            if (_error != null) ...[
              const SizedBox(height: 8),
              Text(_error!, style: const TextStyle(color: AppColors.red)),
            ],
          ]),
        ),
      ),
    );
  }
}
