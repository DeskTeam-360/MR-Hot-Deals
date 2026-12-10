import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';
import '../../widgets/red_header.dart';
import '../../widgets/sheets.dart';
import '../../data/catalog.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).value;
    final saved = ref.watch(savedDealsProvider).value ?? const [];
    if (user == null) {
      return Scaffold(
        appBar: const BrandBar(showBack: false),
        body: EmptyState('Sign in to save deals and keep your coupons.',
            icon: Icons.person_outline,
            action: FilledButton(onPressed: () => context.push('/login'), child: const Text('Sign in or create account'))),
      );
    }
    final name = user.displayName?.isNotEmpty == true ? user.displayName! : 'My account';
    final initials = name.split(' ').where((p) => p.isNotEmpty).take(2).map((p) => p[0].toUpperCase()).join();
    final areaId = ref.watch(selectedAreaProvider);
    final areaName = (ref.watch(areasProvider).value ?? const <Area>[]).where((a) => a.id == areaId).firstOrNull?.name;
    final since = user.metadata.creationTime?.year;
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
                  subtitle: Text('${areaName ?? 'All areas'} · used when location is off'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => showAreaSheet(context, ref),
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
                onPressed: () => FirebaseAuth.instance.signOut(),
                icon: const Icon(Icons.logout),
                label: const Text('Sign out'),
              ),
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
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await FirebaseAuth.instance.currentUser?.updateDisplayName(_name.text.trim());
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
