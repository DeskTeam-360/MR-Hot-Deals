import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../core/theme.dart';
import '../widgets/red_header.dart';
import 'owner_tools.dart';

/// First tab. Staff see what was redeemed today at their branch; owners see that
/// for the whole business, plus deal and membership figures.
class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key, required this.storeId, required this.locationId, required this.onScan});
  final String storeId;
  final String locationId;
  final VoidCallback onScan;

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final _db = FirebaseFirestore.instance;
  final _titles = <String, Future<String>>{};
  bool? _owner;
  late Stream<QuerySnapshot<Map<String, dynamic>>> _today;
  Future<HttpsCallableResult>? _deals;

  @override
  void initState() {
    super.initState();
    _query();
    FirebaseAuth.instance.currentUser?.getIdTokenResult().then((t) {
      if (!mounted) return;
      setState(() {
        _owner = t.claims?['role'] == 'merchant_owner';
        _loadStats();
      });
    });
  }

  void _query() {
    final now = DateTime.now();
    _today = _db
        .collection(Col.redemptions)
        .where('storeId', isEqualTo: widget.storeId)
        .where('redeemedAt', isGreaterThanOrEqualTo: Timestamp.fromDate(DateTime(now.year, now.month, now.day)))
        .orderBy('redeemedAt', descending: true)
        .snapshots();
  }

  void _loadStats() {
    if (_owner != true) return;
    _deals = FirebaseFunctions.instance.httpsCallable('dealStats').call()..ignore();
  }

  Future<String> _title(String id) => _titles[id] ??= _db
      .collection(Col.coupons)
      .doc(id)
      .get()
      .then((d) => d.data()?['title'] as String? ?? 'Deal')
      .catchError((_) => 'Deal');

  void _open(Widget screen) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));

  Widget _section(String text, {Widget? screen}) => Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 6),
        child: Row(children: [
          Expanded(child: Text(text, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800))),
          if (screen != null) TextButton(onPressed: () => _open(screen), child: const Text('Details')),
        ]),
      );

  Widget _figure(String label, String value) => Expanded(
        child: Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 4),
            child: Column(children: [
              FittedBox(child: Text(value, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800))),
              Text(label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 11)),
            ]),
          ),
        ),
      );

  Widget _stats(Future<HttpsCallableResult>? future, Map? sample, List<Widget> Function(Map data) figures) => sample != null
      ? Row(children: figures(sample))
      : FutureBuilder(
        future: future,
        builder: (context, snap) {
          if (snap.hasError) {
            final e = snap.error;
            return Text(e is FirebaseFunctionsException && e.code == 'not-found' ? 'No statistics yet.' : 'Could not load the statistics right now.',
                style: const TextStyle(color: Colors.black54));
          }
          if (!snap.hasData) return const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator()));
          return Row(children: figures(snap.data!.data as Map));
        },
      );

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const RedHeader(title: 'Dashboard'),
          Expanded(
            child: _owner == null
                ? const Center(child: CircularProgressIndicator())
                : RefreshIndicator(
                    onRefresh: () async => setState(() {
                      _query();
                      _loadStats();
                    }),
                    child: StreamBuilder(
                      stream: _today,
                      builder: (context, snap) {
                        final owner = _owner!;
                        final rows = (snap.data?.docs ?? const [])
                            .where((d) => owner || d.data()['locationId'] == widget.locationId)
                            .toList();
                        final perDeal = <String, int>{};
                        for (final d in rows) {
                          final id = '${d.data()['couponId']}';
                          perDeal[id] = (perDeal[id] ?? 0) + 1;
                        }
                        final sample = sampleData.value;
                        if (sample != null) {
                          perDeal
                            ..clear()
                            ..addAll(Map<String, int>.from(sample['today'] as Map));
                        }
                        final total = perDeal.values.fold<int>(0, (a, b) => a + b);
                        final sorted = perDeal.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
                        return ListView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: const EdgeInsets.all(16),
                          children: [
                            FilledButton.icon(
                              onPressed: widget.onScan,
                              style: FilledButton.styleFrom(minimumSize: const Size(0, 52)),
                              icon: const Icon(Icons.qr_code_scanner),
                              label: const Text('Scan to redeem'),
                            ),
                            _section(owner ? 'Redeemed today, all locations' : 'Redeemed today at this location'),
                            if (snap.hasError)
                              const Text('Could not load today\'s redemptions.', style: TextStyle(color: Colors.black54))
                            else if (!snap.hasData)
                              const Center(child: CircularProgressIndicator())
                            else ...[
                              Card(
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(vertical: 18),
                                  child: Column(children: [
                                    Text('$total', style: const TextStyle(fontSize: 42, fontWeight: FontWeight.w800, color: AppColors.red)),
                                    Text(total == 1 ? 'deal redeemed' : 'deals redeemed'),
                                  ]),
                                ),
                              ),
                              if (sorted.isEmpty)
                                const Padding(padding: EdgeInsets.all(12), child: Text('Nothing redeemed yet today.', textAlign: TextAlign.center, style: TextStyle(color: Colors.black54))),
                              for (final e in sorted)
                                Card(
                                  child: ListTile(
                                    leading: const Icon(Icons.local_offer_outlined, color: AppColors.red),
                                    title: sample != null ? Text(e.key) : FutureBuilder(future: _title(e.key), builder: (_, t) => Text(t.data ?? '\u2026')),
                                    trailing: Text('${e.value}\u00d7', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                                  ),
                                ),
                            ],
                            if (owner && kDebugMode)
                              SwitchListTile(
                                contentPadding: EdgeInsets.zero,
                                title: const Text('Sample data'),
                                subtitle: const Text('Random numbers to preview the screens. Nothing is saved.'),
                                value: sample != null,
                                onChanged: (on) => setState(() => setSampleData(on)),
                              ),
                            if (owner) ...[
                              _section('Statistics', screen: const DealStatsScreen()),
                              _stats(sample != null ? null : _deals, sample, (data) {
                                num sum(String key) => (data['deals'] as List).fold<num>(0, (t, d) => t + ((d as Map)[key] as num));
                                return [
                                  _figure('Store views', '${data['storeViews'] ?? 0}'),
                                  _figure('Deal views', '${sum('views')}'),
                                  _figure('Total redeemed', '${sum('redeemed')}'),
                                ];
                              }),
                            ],
                          ],
                        );
                      },
                    ),
                  ),
          ),
        ]),
      );
}
