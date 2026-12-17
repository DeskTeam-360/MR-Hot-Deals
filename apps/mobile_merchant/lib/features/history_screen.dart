import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../core/theme.dart';
import '../widgets/red_header.dart';
import 'owner_tools.dart';

/// Recent redemptions at this branch, grouped by day.
class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key, required this.storeId, required this.locationId});
  final String storeId;
  final String locationId;

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  final _db = FirebaseFirestore.instance;
  final _titles = <String, Future<String>>{};
  late final _rows = _db
      .collection(Col.redemptions)
      .where('storeId', isEqualTo: widget.storeId)
      .orderBy('redeemedAt', descending: true)
      .limit(200)
      .snapshots();

  // A draft or removed deal may not be readable; the redemption is still listed.
  Future<String> _title(String id) => _titles[id] ??= _db
      .collection(Col.coupons)
      .doc(id)
      .get()
      .then((d) => d.data()?['title'] as String? ?? 'Deal')
      .catchError((_) => 'Deal');

  Widget _sampleList(List rows) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final weekAgo = DateTime(now.year, now.month, now.day - 6);
    DateTime at(Object? r) => (r as Map)['at'] as DateTime;
    final todayCount = rows.where((r) => !at(r).isBefore(today)).length;
    final items = <Widget>[
      Padding(
        padding: const EdgeInsets.all(12),
        child: Row(children: [
          _Stat('Today', '$todayCount'),
          const SizedBox(width: 8),
          _Stat('Credit today', '\$${(todayCount * 4.25).toStringAsFixed(2)}'),
          const SizedBox(width: 8),
          _Stat('Last 7 days', '${rows.where((r) => !at(r).isBefore(weekAgo)).length}'),
        ]),
      ),
    ];
    String? day;
    for (final r in rows.cast<Map>()) {
      final when = at(r);
      final label = !when.isBefore(today) ? 'Today' : MaterialLocalizations.of(context).formatMediumDate(when);
      if (label != day) {
        day = label;
        items.add(Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
        ));
      }
      items.add(_RowCard(ListTile(
        leading: const Icon(Icons.check_circle, color: Colors.green),
        title: Text('${r['title']}'),
        subtitle: Text(TimeOfDay.fromDateTime(when).format(context) + (r['mine'] == true ? ' · by you' : '')),
      )));
    }
    return ListView(padding: const EdgeInsets.fromLTRB(4, 4, 4, 16), children: items);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Column(
      children: [
        const RedHeader(title: 'History'),
        Expanded(
          child: sampleData.value != null ? _sampleList(sampleData.value!['history'] as List) : StreamBuilder(
            stream: _rows,
            builder: (context, snapshot) {
              if (snapshot.hasError) return const Center(child: Text('Could not load the history.'));
              if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
              final rows = snapshot.data!.docs.where((d) => d.data()['locationId'] == widget.locationId).toList();
              if (rows.isEmpty) return const Center(child: Text('No redemptions at this location yet.'));

              final now = DateTime.now();
              final today = DateTime(now.year, now.month, now.day);
              final weekAgo = DateTime(now.year, now.month, now.day - 6);
              DateTime at(QueryDocumentSnapshot<Map<String, dynamic>> d) =>
                  (d.data()['redeemedAt'] as Timestamp?)?.toDate() ?? now;
              final todayRows = rows.where((d) => !at(d).isBefore(today)).toList();
              final todayCount = todayRows.length;
              final todayCents = todayRows.fold<int>(
                0,
                (total, d) => total + ((d.data()['amountCredited'] as num?)?.toInt() ?? 0),
              );
              final perDeal = <String, int>{};
              for (final d in todayRows) {
                final id = d.data()['couponId'] as String;
                perDeal[id] = (perDeal[id] ?? 0) + 1;
              }
              final top = perDeal.entries.fold<MapEntry<String, int>?>(
                null,
                (a, b) => a == null || b.value > a.value ? b : a,
              );
              final weekCount = rows.where((d) => !at(d).isBefore(weekAgo)).length;
              final uid = FirebaseAuth.instance.currentUser?.uid;

              final items = <Widget>[
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    children: [
                      _Stat('Today', '$todayCount'),
                      const SizedBox(width: 8),
                      _Stat('Credit today', '\$${(todayCents / 100).toStringAsFixed(2)}'),
                      const SizedBox(width: 8),
                      _Stat('Last 7 days', '$weekCount'),
                    ],
                  ),
                ),
                if (top != null)
                  _RowCard(
                    ListTile(
                      leading: const Icon(Icons.local_fire_department, color: AppColors.red),
                      title: FutureBuilder(
                        future: _title(top.key),
                        builder: (_, c) => Text(c.data ?? '…', style: const TextStyle(fontWeight: FontWeight.w700)),
                      ),
                      subtitle: Text('Top deal today · ${top.value} redeemed'),
                    ),
                  ),
              ];
              String? day;
              for (final doc in rows) {
                final when = at(doc);
                final label = !when.isBefore(today)
                    ? 'Today'
                    : MaterialLocalizations.of(context).formatMediumDate(when);
                if (label != day) {
                  day = label;
                  items.add(
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                      child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
                    ),
                  );
                }
                items.add(
                  _RowCard(
                    ListTile(
                      leading: const Icon(Icons.check_circle, color: Colors.green),
                      title: FutureBuilder(
                        future: _title(doc.data()['couponId'] as String),
                        builder: (_, c) => Text(c.data ?? '…'),
                      ),
                      subtitle: Text(
                        TimeOfDay.fromDateTime(when).format(context) +
                            (doc.data()['staffUid'] == uid ? ' · by you' : ''),
                      ),
                    ),
                  ),
                );
              }
              return ListView(padding: const EdgeInsets.fromLTRB(4, 4, 4, 16), children: items);
            },
          ),
        ),
      ],
    ),
  );
}

class _RowCard extends StatelessWidget {
  const _RowCard(this.child);
  final Widget child;

  @override
  Widget build(BuildContext context) =>
      Card(margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4), child: child);
}

class _Stat extends StatelessWidget {
  const _Stat(this.label, this.value);
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Expanded(
    child: Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 4),
        child: Column(
          children: [
            FittedBox(
              child: Text(value, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
            ),
            Text(label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 12)),
          ],
        ),
      ),
    ),
  );
}
