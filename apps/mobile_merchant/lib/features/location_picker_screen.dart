import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/theme.dart';
import '../widgets/red_header.dart';
import 'merchant_home.dart';

/// Staff picks which branch they are working at; redemptions are recorded
/// against this location and the coupon's `locationIds` is checked server-side.
/// The last choice is remembered on this device and reopened at next launch.
class LocationPickerScreen extends StatefulWidget {
  const LocationPickerScreen({super.key, required this.storeId});
  final String storeId;

  @override
  State<LocationPickerScreen> createState() => _LocationPickerScreenState();
}

class _LocationPickerScreenState extends State<LocationPickerScreen> {
  late final _locations = FirebaseFirestore.instance
      .collection(Col.stores)
      .doc(widget.storeId)
      .collection(Col.locations)
      .snapshots();
  final _prefs = SharedPreferences.getInstance();
  bool _restored = false;

  String get _key => 'location_${FirebaseAuth.instance.currentUser?.uid}_${widget.storeId}';

  Future<void> _open(StoreLocation l) async {
    (await _prefs).setString(_key, l.id);
    if (!mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => MerchantHome(storeId: widget.storeId, locationId: l.id, locationName: l.label ?? l.address),
      ),
    );
  }

  // Runs once per launch, so "Change location" lands on the list and stays there.
  Future<void> _restore(List<StoreLocation> locations) async {
    final saved = (await _prefs).getString(_key);
    final match = locations.where((l) => l.id == saved).firstOrNull;
    if (match != null && mounted) await _open(match);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Column(
      children: [
        RedHeader(
          title: 'Select Location',
          trailing: IconButton(
            tooltip: 'Sign out',
            onPressed: () => FirebaseAuth.instance.signOut(),
            icon: const Icon(Icons.logout, color: Colors.white),
            style: IconButton.styleFrom(backgroundColor: Colors.white24),
          ),
        ),
        Expanded(
          child: StreamBuilder(
            stream: _locations,
            builder: (context, snap) {
              if (!snap.hasData) return const Center(child: CircularProgressIndicator());
              final locs = snap.data!.docs.map((d) => StoreLocation.fromMap(d.id, widget.storeId, d.data())).toList();
              // An empty cached snapshot can arrive first; wait for real rows.
              if (!_restored && locs.isNotEmpty) {
                _restored = true;
                WidgetsBinding.instance.addPostFrameCallback((_) => _restore(locs));
              }
              return ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  for (final l in locs)
                    Card(
                      child: ListTile(
                        leading: const Icon(Icons.storefront, color: AppColors.red),
                        title: Text(l.label ?? l.address, style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text(l.fullAddress),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => _open(l),
                      ),
                    ),
                ],
              );
            },
          ),
        ),
      ],
    ),
  );
}
