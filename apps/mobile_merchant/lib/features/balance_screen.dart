import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../widgets/red_header.dart';

/// Owner only: what the platform still owes the store, and past payouts.
class BalanceScreen extends StatefulWidget {
  const BalanceScreen({super.key, required this.storeId});
  final String storeId;

  @override
  State<BalanceScreen> createState() => _BalanceScreenState();
}

class _BalanceScreenState extends State<BalanceScreen> {
  final _db = FirebaseFirestore.instance;
  late final _store = _db.collection(Col.stores).doc(widget.storeId).snapshots();
  late final _payouts = _db
      .collection(Col.payouts)
      .where('storeId', isEqualTo: widget.storeId)
      .orderBy('createdAt', descending: true)
      .limit(50)
      .snapshots();

  static String _money(Object? cents) => '\$${(((cents as num?) ?? 0) / 100).toStringAsFixed(2)}';

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const RedHeader(title: 'Balance & payouts', back: true),
          Expanded(
            child: ListView(padding: const EdgeInsets.all(16), children: [
              StreamBuilder(
                stream: _store,
                builder: (_, s) => Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(children: [
                      const Text('Still owed to you'),
                      Text(s.hasData ? _money(s.data!.data()?['balance']) : '\u2026',
                          style: const TextStyle(fontSize: 32, fontWeight: FontWeight.w800)),
                    ]),
                  ),
                ),
              ),
              const Padding(
                padding: EdgeInsets.fromLTRB(4, 16, 4, 4),
                child: Text('Payouts received', style: TextStyle(fontWeight: FontWeight.w700)),
              ),
              StreamBuilder(
                stream: _payouts,
                builder: (context, snap) {
                  if (snap.hasError) return const Text('Could not load the payouts.');
                  if (!snap.hasData) return const Center(child: CircularProgressIndicator());
                  if (snap.data!.docs.isEmpty) return const Text('No payouts yet.');
                  return Column(children: [
                    for (final d in snap.data!.docs)
                      Card(
                        child: ListTile(
                          title: Text(_money(d.data()['amount']), style: const TextStyle(fontWeight: FontWeight.w700)),
                          subtitle: Text([
                            if (d.data()['createdAt'] case final Timestamp at)
                              MaterialLocalizations.of(context).formatMediumDate(at.toDate()),
                            if (d.data()['period'] case final String period) period,
                            if (d.data()['reference'] case final String ref) ref,
                          ].join(' \u00b7 ')),
                        ),
                      ),
                  ]);
                },
              ),
            ]),
          ),
        ]),
      );
}
