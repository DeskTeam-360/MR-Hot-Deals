import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';

import '../data/feedback.dart';
import '../widgets/red_header.dart';

/// Step 2: staff reviews the deal and its conditions, then confirms.
/// `preview` comes from `verifyRedeem`: { redeemId, couponTitle, conditions,
/// userName, storeName }.
class VerifyScreen extends StatefulWidget {
  const VerifyScreen({super.key, required this.preview, required this.locationId});
  final Map<String, dynamic> preview;
  final String locationId;

  @override
  State<VerifyScreen> createState() => _VerifyScreenState();
}

class _VerifyScreenState extends State<VerifyScreen> {
  bool _busy = false;
  bool _done = false;

  Future<void> _confirm() async {
    setState(() => _busy = true);
    try {
      await FirebaseFunctions.instance.httpsCallable('confirmRedeem').call({
        'redeemId': widget.preview['redeemId'],
        'locationId': widget.locationId,
      });
      setState(() => _done = true);
      redeemFeedback(true);
    } on FirebaseFunctionsException catch (e) {
      redeemFeedback(false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message ?? e.code)));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.preview;
    final conditions = (p['conditions'] as List?)?.cast<String>() ?? const [];
    return Scaffold(
      body: Column(
        children: [
          const RedHeader(title: 'Verify Redemption', back: true),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.all(24),
              children: [
                if (_done) ...[
                  const Icon(Icons.check_circle, color: Colors.green, size: 96),
                  const Text(
                    'Redeemed!',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 24),
                  FilledButton(onPressed: () => Navigator.pop(context), child: const Text('Scan Next')),
                ] else ...[
                  Text(
                    p['couponTitle'] as String? ?? '',
                    style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
                  ),
                  Text('Customer: ${p['userName'] ?? '-'}'),
                  if (p['memberPlan'] case final String plan)
                    Align(
                      alignment: Alignment.centerLeft,
                      child: Chip(
                        avatar: const Icon(Icons.workspace_premium, color: Color(0xFF1F7A45), size: 18),
                        label: Text('Member \u00b7 $plan', style: const TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF1F7A45))),
                        backgroundColor: const Color(0xFFE6F4EC),
                      ),
                    ),
                  const SizedBox(height: 16),
                  const Text('Check these conditions:', style: TextStyle(fontWeight: FontWeight.w700)),
                  for (final c in conditions)
                    ListTile(dense: true, leading: const Icon(Icons.check_box_outlined), title: Text(c)),
                  const SizedBox(height: 24),
                  FilledButton(
                    onPressed: _busy ? null : _confirm,
                    child: Text(_busy ? 'Confirming…' : 'Confirm Redemption'),
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
