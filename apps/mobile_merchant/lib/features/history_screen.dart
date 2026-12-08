import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

/// Latest redemptions at this branch.
class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key, required this.storeId, required this.locationId});
  final String storeId;
  final String locationId;

  @override
  Widget build(BuildContext context) {
    final db = FirebaseFirestore.instance;
    final query = db.collection(Col.redemptions).where('storeId', isEqualTo: storeId).orderBy('redeemedAt', descending: true).limit(100);
    return Scaffold(
      appBar: AppBar(title: const Text('Recent redemptions')),
      body: StreamBuilder(
        stream: query.snapshots(),
        builder: (context, snapshot) {
          if (snapshot.hasError) return const Center(child: Text('Could not load the history.'));
          if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
          final rows = snapshot.data!.docs.where((d) => d.data()['locationId'] == locationId).toList();
          if (rows.isEmpty) return const Center(child: Text('No redemptions at this location yet.'));
          return ListView.separated(
            itemCount: rows.length,
            separatorBuilder: (_, _) => const Divider(height: 1),
            itemBuilder: (_, i) {
              final data = rows[i].data();
              final at = (data['redeemedAt'] as Timestamp?)?.toDate();
              return ListTile(
                leading: const Icon(Icons.check_circle, color: Colors.green),
                title: FutureBuilder(
                  future: db.collection(Col.coupons).doc(data['couponId'] as String).get(),
                  builder: (_, c) => Text(c.data?.data()?['title'] as String? ?? 'Coupon'),
                ),
                subtitle: Text(at == null
                    ? ''
                    : '${at.month}/${at.day}/${at.year} ${TimeOfDay.fromDateTime(at).format(context)}'),
              );
            },
          );
        },
      ),
    );
  }
}
