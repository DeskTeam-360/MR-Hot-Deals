import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../widgets/red_header.dart';

/// The store's deals. Owners can pause a live one (stock ran out, too busy) and resume it.
class DealsScreen extends StatefulWidget {
  const DealsScreen({super.key, required this.storeId});
  final String storeId;

  @override
  State<DealsScreen> createState() => _DealsScreenState();
}

class _DealsScreenState extends State<DealsScreen> {
  late final _deals =
      FirebaseFirestore.instance.collection(Col.coupons).where('storeId', isEqualTo: widget.storeId).snapshots();
  late final _token = FirebaseAuth.instance.currentUser?.getIdTokenResult();
  // Wallet entries customers can still use, counted per deal.
  late final _held = FirebaseFirestore.instance
      .collection(Col.userCoupons)
      .where('storeId', isEqualTo: widget.storeId)
      .where('status', isEqualTo: 'active')
      .snapshots();
  Map<String, int> _heldBy = const {};
  final _busy = <String>{};

  static const _labels = {
    'published': 'Live',
    'paused': 'Paused',
    'pendingReview': 'In review',
    'draft': 'Draft',
    'rejected': 'Rejected',
    'ended': 'Ended',
    'retiring': 'Leaving (still held)',
  };

  Future<void> _setPaused(String id, bool paused) async {
    setState(() => _busy.add(id));
    try {
      await FirebaseFunctions.instance.httpsCallable('setDealPaused').call({'couponId': id, 'paused': paused});
    } on FirebaseFunctionsException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message ?? e.code)));
    } finally {
      if (mounted) setState(() => _busy.remove(id));
    }
  }

  Future<void> _trash(String id, String title) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Move "$title" to trash?'),
        content: const Text('It leaves the app and cannot be bought any more. Customers who already have it can still use it; it goes to Trash once nobody holds it.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Move to trash')),
        ],
      ),
    );
    if (ok != true) return;
    setState(() => _busy.add(id));
    try {
      final r = (await FirebaseFunctions.instance.httpsCallable('retireDeal').call({'couponId': id})).data as Map;
      final msg = r['trashed'] == true
          ? 'Moved to trash.'
          : '${r['holders']} customer(s) still hold it. It moves to trash once they are done.';
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    } on FirebaseFunctionsException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message ?? e.code)));
    } finally {
      if (mounted) setState(() => _busy.remove(id));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const RedHeader(title: 'Deals'),
          Expanded(
            child: FutureBuilder(
              future: _token,
              builder: (context, token) => StreamBuilder(
                stream: _deals,
                builder: (context, snap) {
                  if (snap.hasError) return const Center(child: Text('Could not load the deals.'));
                  if (!snap.hasData) return const Center(child: CircularProgressIndicator());
                  final docs = snap.data!.docs;
                  if (docs.isEmpty) return const Center(child: Text('No deals yet. Create one on the web portal.'));
                  final owner = token.data?.claims?['role'] == 'merchant_owner';
                  return StreamBuilder(
                    stream: _held,
                    builder: (context, held) {
                      final counts = <String, int>{};
                      for (final d in held.data?.docs ?? const []) {
                        final id = d.data()['couponId'] as String?;
                        if (id != null) counts[id] = (counts[id] ?? 0) + 1;
                      }
                      _heldBy = counts;
                      return ListView(padding: const EdgeInsets.all(16), children: [
                    for (final d in docs) _card(d.id, d.data(), owner),
                  ]);
                    },
                  );
                },
              ),
            ),
          ),
        ]),
      );

  Widget _card(String id, Map<String, dynamic> data, bool owner) {
    final status = data['status'] as String? ?? 'draft';
    final switchable = status == 'published' || status == 'paused';
    return Card(
      child: ListTile(
        title: Text(data['title'] as String? ?? 'Deal', style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Text('${_labels[status] ?? status} \u00b7 ${data['usedCount'] ?? 0} redeemed \u00b7 ${_heldBy[id] ?? 0} held'),
        trailing: Row(mainAxisSize: MainAxisSize.min, children: [
          if (switchable)
            Switch(
              value: status == 'published',
              onChanged: owner && !_busy.contains(id) ? (on) => _setPaused(id, !on) : null,
            ),
          if (owner && status != 'retiring')
            IconButton(
              tooltip: 'Move to trash',
              icon: const Icon(Icons.delete_outline),
              onPressed: _busy.contains(id) ? null : () => _trash(id, data['title'] as String? ?? 'this deal'),
            ),
        ]),
      ),
    );
  }
}
