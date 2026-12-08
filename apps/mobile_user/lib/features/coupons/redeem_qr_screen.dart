import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../widgets/brand_header.dart';

/// Shows a short-lived QR (+ 6-digit code) that store staff scan, refreshes it
/// before expiry, and switches to a success screen once staff confirms.
class RedeemQrScreen extends StatefulWidget {
  const RedeemQrScreen({super.key, required this.userCouponId});
  final String userCouponId;

  @override
  State<RedeemQrScreen> createState() => _RedeemQrScreenState();
}

class _RedeemQrScreenState extends State<RedeemQrScreen> {
  String? _token;
  String? _code;
  String? _error;
  DateTime _expiresAt = DateTime.now();
  bool _loading = false;
  bool _done = false;
  Timer? _tick;
  StreamSubscription<DocumentSnapshot<Map<String, dynamic>>>? _sub;
  Object? _initialRedemption;
  bool _seenFirst = false;

  @override
  void initState() {
    super.initState();
    _sub = FirebaseFirestore.instance.collection(Col.userCoupons).doc(widget.userCouponId).snapshots().listen((d) {
      final id = d.data()?['lastRedemptionId'];
      if (!_seenFirst) {
        _seenFirst = true;
        _initialRedemption = id;
      } else if (id != null && id != _initialRedemption) {
        _tick?.cancel();
        setState(() => _done = true);
      }
    });
    _refresh();
    _tick = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_error == null && !_loading && DateTime.now().isAfter(_expiresAt.subtract(const Duration(seconds: 5)))) {
        _refresh();
      }
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _tick?.cancel();
    _sub?.cancel();
    super.dispose();
  }

  Future<void> _refresh() async {
    _loading = true;
    try {
      final res = await FirebaseFunctions.instance
          .httpsCallable('createRedeemToken')
          .call({'userCouponId': widget.userCouponId});
      final data = Map<String, dynamic>.from(res.data as Map);
      if (!mounted) return;
      setState(() {
        _token = data['token'] as String;
        _code = data['code'] as String;
        _expiresAt = DateTime.fromMillisecondsSinceEpoch((data['expiresAt'] as num).toInt());
        _error = null;
      });
    } on FirebaseFunctionsException catch (e) {
      if (mounted) setState(() => _error = e.message ?? 'Could not create the code.');
    } catch (_) {
      if (mounted) setState(() => _error = 'Could not create the code. Check your connection.');
    } finally {
      _loading = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final left = _expiresAt.difference(DateTime.now()).inSeconds.clamp(0, 60);
    return Scaffold(
      appBar: const BrandBar(),
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            if (_done) ...[
              const Icon(Icons.check_circle, color: Colors.green, size: 96),
              const SizedBox(height: 12),
              const Text('Redeemed!', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
              const Text('Enjoy your deal.'),
              const SizedBox(height: 24),
              FilledButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Done')),
            ] else if (_error != null) ...[
              Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.red)),
              const SizedBox(height: 16),
              OutlinedButton(
                  onPressed: () => setState(() {
                        _error = null;
                        _expiresAt = DateTime.now();
                      }),
                  child: const Text('Try again')),
            ] else ...[
              const Text('Show this to the staff', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
              const SizedBox(height: 16),
              SizedBox(
                width: 240,
                height: 240,
                child: _token == null ? const Center(child: CircularProgressIndicator()) : QrImageView(data: _token!),
              ),
              const SizedBox(height: 12),
              Text('Code: ${_code ?? '------'}',
                  style: const TextStyle(fontSize: 22, letterSpacing: 4, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Text('Refreshes in ${left}s', style: const TextStyle(color: AppColors.muted)),
            ],
          ]),
        ),
      ),
    );
  }
}
