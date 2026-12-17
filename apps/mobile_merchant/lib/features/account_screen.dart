import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../data/push.dart';
import '../widgets/red_header.dart';
import 'balance_screen.dart';
import 'members_screen.dart';
import 'owner_tools.dart';
import 'reviews_screen.dart';

/// Who is signed in, which branch they are working at, and sign out.
class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key, required this.storeId, required this.locationName});
  final String storeId;
  final String locationName;

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  final _user = FirebaseAuth.instance.currentUser;
  late final _store = FirebaseFirestore.instance.collection(Col.stores).doc(widget.storeId).get();
  late final _token = _user?.getIdTokenResult();

  void _toast(String text) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));

  Future<void> _resetPassword() async {
    final email = _user?.email;
    if (email == null) return;
    try {
      await FirebaseAuth.instance.sendPasswordResetEmail(email: email);
      if (mounted) _toast('Password reset link sent to $email.');
    } on FirebaseAuthException catch (e) {
      if (mounted) _toast(e.message ?? e.code);
    }
  }

  Future<void> _signOut() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign out?'),
        content: const Text('You will need your email and password to sign in again.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Sign out')),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    // Drop the pushed screens first, otherwise they stay on top of the sign-in page.
    Navigator.of(context).popUntil((r) => r.isFirst);
    await Push.unregister();
    await FirebaseAuth.instance.signOut();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Column(
      children: [
        const RedHeader(title: 'Account'),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: ListTile(
                  leading: const CircleAvatar(child: Icon(Icons.person)),
                  title: Text(_user?.email ?? '-'),
                  subtitle: FutureBuilder(
                    future: _token,
                    builder: (_, t) => Text(switch (t.data?.claims?['role']) {
                      'merchant_owner' => 'Owner',
                      'merchant_staff' => 'Staff',
                      _ => '',
                    }),
                  ),
                ),
              ),
              Card(
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(Icons.storefront),
                      title: FutureBuilder(
                        future: _store,
                        builder: (_, s) => Text(s.data?.data()?['name'] as String? ?? 'Store'),
                      ),
                      subtitle: Text(widget.locationName),
                    ),
                    ListTile(
                      leading: const Icon(Icons.swap_horiz),
                      title: const Text('Change location'),
                      onTap: () => Navigator.of(context).pop(),
                    ),
                    ListTile(
                      leading: const Icon(Icons.lock_reset),
                      title: const Text('Change password'),
                      onTap: _resetPassword,
                    ),
                  ],
                ),
              ),
              FutureBuilder(
                future: _token,
                builder: (context, token) => token.data?.claims?['role'] != 'merchant_owner'
                    ? const SizedBox.shrink()
                    : Card(
                        child: Column(children: [
                          ListTile(
                            leading: const Icon(Icons.account_balance_wallet_outlined),
                            title: const Text('Balance & payouts'),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => Navigator.of(context)
                                .push(MaterialPageRoute(builder: (_) => BalanceScreen(storeId: widget.storeId))),
                          ),
                          ListTile(
                            leading: const Icon(Icons.workspace_premium_outlined),
                            title: const Text('Members'),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => Navigator.of(context)
                                .push(MaterialPageRoute(builder: (_) => const MembersScreen())),
                          ),
                          ListTile(
                            leading: const Icon(Icons.card_membership),
                            title: const Text('Membership plans'),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => Navigator.of(context)
                                .push(MaterialPageRoute(builder: (_) => PlansScreen(storeId: widget.storeId))),
                          ),
                          ListTile(
                            leading: const Icon(Icons.insights),
                            title: const Text('Membership report'),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => Navigator.of(context)
                                .push(MaterialPageRoute(builder: (_) => const MembershipReportScreen())),
                          ),
                          ListTile(
                            leading: const Icon(Icons.bar_chart),
                            title: const Text('Deal statistics'),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => Navigator.of(context)
                                .push(MaterialPageRoute(builder: (_) => const DealStatsScreen())),
                          ),
                          ListTile(
                            leading: const Icon(Icons.campaign_outlined),
                            title: const Text('Send notification'),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => Navigator.of(context)
                                .push(MaterialPageRoute(builder: (_) => const SendMessageScreen())),
                          ),
                          ListTile(
                            leading: const Icon(Icons.reviews_outlined),
                            title: const Text('Customer reviews'),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => Navigator.of(context)
                                .push(MaterialPageRoute(builder: (_) => ReviewsScreen(storeId: widget.storeId))),
                          ),
                        ]),
                      ),
              ),
              Card(
                child: ListTile(
                  leading: const Icon(Icons.logout, color: Colors.red),
                  title: const Text('Sign out', style: TextStyle(color: Colors.red)),
                  onTap: _signOut,
                ),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}
