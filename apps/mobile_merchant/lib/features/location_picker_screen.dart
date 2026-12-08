import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import 'scan_screen.dart';

/// Staff picks which branch they are working at; redemptions are recorded
/// against this location and the coupon's `locationIds` is checked server-side.
class LocationPickerScreen extends StatelessWidget {
  const LocationPickerScreen({super.key, required this.storeId});
  final String storeId;

  @override
  Widget build(BuildContext context) {
    final query = FirebaseFirestore.instance
        .collection(Col.stores)
        .doc(storeId)
        .collection(Col.locations);
    return Scaffold(
      appBar: AppBar(title: const Text('Select Location'), actions: [
        IconButton(tooltip: 'Sign out', onPressed: () => FirebaseAuth.instance.signOut(), icon: const Icon(Icons.logout)),
      ]),
      body: StreamBuilder(
        stream: query.snapshots(),
        builder: (context, snap) {
          if (!snap.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          final locs = snap.data!.docs
              .map((d) => StoreLocation.fromMap(d.id, storeId, d.data()))
              .toList();
          return ListView(children: [
            for (final l in locs)
              ListTile(
                leading: const Icon(Icons.storefront),
                title: Text(l.label ?? l.address),
                subtitle: Text(l.fullAddress),
                onTap: () => Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) =>
                        ScanScreen(storeId: storeId, locationId: l.id))),
              ),
          ]);
        },
      ),
    );
  }
}
