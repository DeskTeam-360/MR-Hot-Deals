import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../data/feedback.dart';
import '../widgets/red_header.dart';
import 'verify_screen.dart';

/// Scans the user's rotating QR (or accepts the 6-digit fallback code) and
/// asks the server to verify it. Nothing is redeemed until staff confirms.
class ScanScreen extends StatefulWidget {
  const ScanScreen({super.key, required this.storeId, required this.locationId});
  final String storeId;
  final String locationId;

  @override
  State<ScanScreen> createState() => _ScanScreenState();
}

class _ScanScreenState extends State<ScanScreen> {
  final _controller = MobileScannerController();
  bool _busy = false;

  Future<void> _verify({String? token, String? code}) async {
    if (_busy) return;
    setState(() => _busy = true);
    await _controller.stop();
    try {
      final res = await FirebaseFunctions.instance.httpsCallable('verifyRedeem').call({
        'token': token,
        'code': code,
        'locationId': widget.locationId,
      });
      if (!mounted) return;
      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) =>
              VerifyScreen(preview: Map<String, dynamic>.from(res.data as Map), locationId: widget.locationId),
        ),
      );
    } on FirebaseFunctionsException catch (e) {
      redeemFeedback(false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message ?? e.code)));
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
        await _controller.start();
      }
    }
  }

  Future<void> _enterCode() async {
    final ctrl = TextEditingController();
    final code = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Enter 6-digit code'),
        content: TextField(controller: ctrl, keyboardType: TextInputType.number, maxLength: 6, autofocus: true),
        actions: [TextButton(onPressed: () => Navigator.pop(ctx, ctrl.text), child: const Text('Verify'))],
      ),
    );
    if (code != null && code.length == 6) await _verify(code: code);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Column(
      children: [
        RedHeader(
          title: 'Redeem',
          trailing: IconButton(
            tooltip: 'Enter code',
            onPressed: _enterCode,
            icon: const Icon(Icons.dialpad, color: Colors.white),
            style: IconButton.styleFrom(backgroundColor: Colors.white24),
          ),
        ),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: Stack(
                children: [
                  MobileScanner(
                    controller: _controller,
                    onDetect: (capture) {
                      final raw = capture.barcodes.firstOrNull?.rawValue;
                      if (raw != null) _verify(token: raw);
                    },
                  ),
                  if (_busy) const Center(child: CircularProgressIndicator()),
                ],
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
          child: OutlinedButton.icon(
            onPressed: _enterCode,
            icon: const Icon(Icons.dialpad),
            label: const Text('Enter 6-digit code'),
          ),
        ),
      ],
    ),
  );
}
