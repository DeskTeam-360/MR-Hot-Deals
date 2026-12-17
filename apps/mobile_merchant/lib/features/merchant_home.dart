import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';

import '../data/push.dart';
import 'account_screen.dart';
import 'dashboard_screen.dart';
import 'deals_screen.dart';
import 'history_screen.dart';
import 'scan_screen.dart';

/// Bottom tabs once a branch is chosen. Only the visible tab is built, so the
/// camera is off while History or Account is open.
class MerchantHome extends StatefulWidget {
  const MerchantHome({super.key, required this.storeId, required this.locationId, required this.locationName});
  final String storeId;
  final String locationId;
  final String locationName;

  @override
  State<MerchantHome> createState() => _MerchantHomeState();
}

class _MerchantHomeState extends State<MerchantHome> {
  int _tab = 0;
  StreamSubscription<RemoteMessage>? _messages;

  @override
  void initState() {
    super.initState();
    Push.register();
    // Counted once a day for the dashboards; never worth bothering staff about.
    FirebaseFunctions.instance.httpsCallable('trackVisit').call().ignore();
    // Android does not show a notification while the app is open, so say it here.
    _messages = FirebaseMessaging.onMessage.listen((m) {
      final n = m.notification;
      if (n == null || !mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('${n.title}: ${n.body}')));
    });
  }

  @override
  void dispose() {
    _messages?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: switch (_tab) {
      0 => DashboardScreen(storeId: widget.storeId, locationId: widget.locationId, onScan: () => setState(() => _tab = 1)),
      1 => ScanScreen(storeId: widget.storeId, locationId: widget.locationId),
      2 => HistoryScreen(storeId: widget.storeId, locationId: widget.locationId),
      3 => DealsScreen(storeId: widget.storeId),
      _ => AccountScreen(storeId: widget.storeId, locationName: widget.locationName),
    },
    bottomNavigationBar: NavigationBar(
      selectedIndex: _tab,
      onDestinationSelected: (i) => setState(() => _tab = i),
      destinations: const [
        NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: 'Dashboard'),
        NavigationDestination(icon: Icon(Icons.qr_code_scanner), label: 'Redeem'),
        NavigationDestination(icon: Icon(Icons.history), label: 'History'),
        NavigationDestination(icon: Icon(Icons.local_offer_outlined), label: 'Deals'),
        NavigationDestination(icon: Icon(Icons.person_outline), label: 'Account'),
      ],
    ),
  );
}
