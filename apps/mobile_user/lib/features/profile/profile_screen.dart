import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../data/providers.dart';
import '../../data/membership.dart';
import '../../data/push.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';
import '../../widgets/red_header.dart';
import '../../widgets/sheets.dart';
import '../../data/catalog.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  Future<void> _confirmLogout(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        icon: const CircleAvatar(radius: 28, backgroundColor: AppColors.cream, child: Icon(Icons.logout, color: AppColors.ink)),
        title: const Text('Log out?', style: TextStyle(fontWeight: FontWeight.w800)),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('Your saved deals and savings stay with your account. Log back in any time.', textAlign: TextAlign.center),
          const SizedBox(height: 20),
          SizedBox(width: double.infinity, child: FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Log Out'))),
          const SizedBox(height: 8),
          SizedBox(width: double.infinity, child: OutlinedButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel'))),
        ]),
      ),
    );
    if (ok == true) await FirebaseAuth.instance.signOut();
  }

  Future<void> _confirmDelete(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        icon: const CircleAvatar(radius: 28, backgroundColor: AppColors.redSoft, child: Icon(Icons.delete_outline, color: AppColors.red)),
        title: const Text('Delete your account?', textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w800)),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('This permanently removes your profile, saved deals and savings history. This can\'t be undone.', textAlign: TextAlign.center),
          const SizedBox(height: 20),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              style: FilledButton.styleFrom(backgroundColor: AppColors.redDark),
              child: const Text('Delete Account'),
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(width: double.infinity, child: OutlinedButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Go back'))),
        ]),
      ),
    );
    if (ok != true || !context.mounted) return;
    try {
      await FirebaseFunctions.instance.httpsCallable('deleteAccount').call();
      try {
        await FirebaseAuth.instance.signOut();
      } catch (_) {}
      if (context.mounted) context.go('/account-deleted');
    } catch (_) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Could not delete the account. Please try again.')));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).value;
    // Count only saved deals that still exist in the catalog (ended or removed ones are not listed on /saved).
    final savedIds = ref.watch(savedDealsProvider).value ?? const <String>[];
    final catalog = ref.watch(catalogProvider).value;
    final saved = catalog == null ? const [] : catalog.byIds(savedIds);
    if (user == null) {
      return Scaffold(
        body: Container(
          width: double.infinity,
          decoration: const BoxDecoration(
            gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [AppColors.red, Color(0xFFE5481F)]),
          ),
          padding: EdgeInsets.fromLTRB(24, MediaQuery.paddingOf(context).top + 24, 24, 24),
          child: Column(children: [
            const Spacer(flex: 2),
            const Wordmark(size: 48),
            const SizedBox(height: 28),
            const Text('You\u2019re logged out', style: TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            const Text('Log back in to see your saved deals and savings tracker.',
                textAlign: TextAlign.center, style: TextStyle(color: Colors.white70)),
            const Spacer(flex: 3),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: () => context.push('/login'),
                style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: AppColors.red, minimumSize: const Size(0, 52)),
                child: const Text('Log In'),
              ),
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: () => context.push('/login'),
                style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: Colors.white54), minimumSize: const Size(0, 52)),
                child: const Text('Create an account'),
              ),
            ),
          ]),
        ),
      );
    }
    final name = user.displayName?.isNotEmpty == true ? user.displayName! : 'My account';
    final initials = name.split(' ').where((p) => p.isNotEmpty).take(2).map((p) => p[0].toUpperCase()).join();
    final areaId = ref.watch(selectedAreaProvider);
    final areaName = (ref.watch(areasProvider).value ?? const <Area>[]).where((a) => a.id == areaId).firstOrNull?.name;
    final since = user.metadata.creationTime?.year;
    final profile = ref.watch(userDocProvider).value;
    final sharing = ref.watch(locationSharingProvider);
    final alerts = profile?['dealAlerts'] != false;
    Widget row(String label, String value) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, style: const TextStyle(fontSize: 11, color: AppColors.muted)),
            Text(value, style: const TextStyle(fontWeight: FontWeight.w700)),
          ]),
        );
    return Scaffold(
      body: ListView(padding: EdgeInsets.zero, children: [
        RedHeader(
          title: 'Profile',
          trailing: IconButton(
            tooltip: 'Edit details',
            onPressed: () => context.push('/profile/edit'),
            icon: const Icon(Icons.edit_outlined, color: Colors.white),
            style: IconButton.styleFrom(backgroundColor: Colors.white24),
          ),
          child: Padding(
            padding: const EdgeInsets.only(top: 8, bottom: 8),
            child: Column(children: [
              CircleAvatar(
                radius: 42,
                backgroundColor: Colors.white,
                child: Text(initials.isEmpty ? '?' : initials, style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: AppColors.red)),
              ),
              const SizedBox(height: 10),
              Text(name, style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800)),
              Text([if (since != null) 'Member since $since', ?areaName].join(' · '), style: const TextStyle(color: Colors.white70, fontSize: 12)),
            ]),
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(children: [
            Card(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  row('Name', name),
                  const Divider(height: 1),
                  row('Contact number', (profile?['phone'] as String?)?.isNotEmpty == true ? profile!['phone'] as String : 'Not added'),
                  const Divider(height: 1),
                  row('Email', user.email ?? '—'),
                ]),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              margin: EdgeInsets.zero,
              child: Column(children: [
                ListTile(
                  title: const Text('Home area', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(areaName == null ? 'Not picked · deals follow your location' : '$areaName · deals shown here'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => showAreaSheet(context, ref),
                ),
                SwitchListTile(
                  title: const Text('Location sharing', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(!sharing ? 'Off \u00b7 using your home area' : areaName == null ? 'On \u00b7 showing deals near you' : 'On \u00b7 used when no home area is picked'),
                  value: sharing,
                  onChanged: (v) => ref.read(locationSharingProvider.notifier).set(v),
                ),
                SwitchListTile(
                  title: const Text('Deal alerts', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: const Text('New deals nearby and saved deals ending'),
                  value: alerts,
                  onChanged: (v) {
                    FirebaseFirestore.instance.collection('users').doc(user.uid).set({'dealAlerts': v}, SetOptions(merge: true));
                    Push.setAlerts(v);
                  },
                ),
                // Members keep the entry even when memberships are switched off, so they can cancel.
                if (ref.watch(membershipConfigProvider).value?.enabled == true ||
                    ref.watch(membershipProvider).active ||
                    liveStoreSubs(ref.watch(userDocProvider).value).isNotEmpty)
                  ListTile(
                    leading: const Icon(Icons.workspace_premium_outlined, color: AppColors.red),
                    title: const Text('My memberships', style: TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text(() {
                      final n = liveStoreSubs(ref.watch(userDocProvider).value).length + (ref.watch(membershipProvider).active ? 1 : 0);
                      return n == 0 ? 'Not a member yet' : '$n membership${n == 1 ? '' : 's'}';
                    }()),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push('/memberships'),
                  ),
                ListTile(
                  leading: const Icon(Icons.credit_card, color: AppColors.red),
                  title: const Text('Payments', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: const Text('Saved cards and purchase history'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/payments'),
                ),
                ListTile(
                  leading: const Icon(Icons.bookmark_border, color: AppColors.red),
                  title: Text('Saved Deals (${saved.length})', style: const TextStyle(fontWeight: FontWeight.w700)),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/saved'),
                ),
              ]),
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () => _confirmLogout(context),
                icon: const Icon(Icons.logout),
                label: const Text('Sign out'),
              ),
            ),
            TextButton(
              onPressed: () => _confirmDelete(context),
              child: const Text('Delete account', style: TextStyle(color: AppColors.red)),
            ),
          ]),
        ),
      ]),
    );
  }
}

class EditProfileScreen extends ConsumerStatefulWidget {
  const EditProfileScreen({super.key});

  @override
  ConsumerState<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends ConsumerState<EditProfileScreen> {
  late final _name = TextEditingController(text: FirebaseAuth.instance.currentUser?.displayName ?? '');
  late final _phone = TextEditingController(text: (ref.read(userDocProvider).value?['phone'] as String?) ?? '');
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      final u = FirebaseAuth.instance.currentUser;
      await u?.updateDisplayName(_name.text.trim());
      if (u != null) {
        await FirebaseFirestore.instance.collection('users').doc(u.uid).set({'displayName': _name.text.trim(), 'phone': _phone.text.trim()}, SetOptions(merge: true));
      }
      ref.invalidate(authProvider);
      if (mounted) context.pop();
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Could not save. Please try again.')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const RedHeader(title: 'Edit your details', back: true),
          Expanded(
            child: ListView(padding: const EdgeInsets.all(16), children: [
              const Text('Name', style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              TextField(controller: _name, decoration: const InputDecoration(border: OutlineInputBorder(), filled: true, fillColor: Colors.white)),
              const SizedBox(height: 16),
              const Text('Contact number', style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              TextField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(border: OutlineInputBorder(), filled: true, fillColor: Colors.white),
              ),
              const SizedBox(height: 16),
              const Text('Email', style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              TextField(
                enabled: false,
                controller: TextEditingController(text: FirebaseAuth.instance.currentUser?.email ?? ''),
                decoration: const InputDecoration(border: OutlineInputBorder(), filled: true, fillColor: Colors.white),
              ),
              const SizedBox(height: 28),
              FilledButton(onPressed: _busy ? null : _save, child: const Text('Save changes')),
              const SizedBox(height: 10),
              OutlinedButton(onPressed: () => context.pop(), child: const Text('Cancel')),
            ]),
          ),
        ]),
      );
}

class SavedDealsScreen extends ConsumerWidget {
  const SavedDealsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ids = ref.watch(savedDealsProvider).value ?? const [];
    return Scaffold(
      appBar: const BrandBar(),
      body: CatalogBuilder(builder: (context, catalog) {
        final deals = catalog.byIds(ids);
        if (deals.isEmpty) return const EmptyState('No saved deals yet.', icon: Icons.bookmark_border);
        return ListView(padding: const EdgeInsets.all(12), children: [for (final c in deals) DealRow(catalog: catalog, coupon: c)]);
      }),
    );
  }
}
