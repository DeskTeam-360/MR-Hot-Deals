import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).value;
    final saved = ref.watch(savedDealsProvider).value ?? const [];
    return Scaffold(
      appBar: const BrandBar(showBack: false),
      body: user == null
          ? EmptyState('Sign in to save deals and keep your coupons.',
              icon: Icons.person_outline,
              action: FilledButton(onPressed: () => context.push('/login'), child: const Text('Sign in or create account')))
          : ListView(children: [
              ListTile(
                leading: CircleAvatar(
                  backgroundColor: AppColors.redSoft,
                  child: Text((user.displayName?.isNotEmpty == true ? user.displayName! : user.email ?? '?').substring(0, 1).toUpperCase(),
                      style: const TextStyle(color: AppColors.red, fontWeight: FontWeight.w700)),
                ),
                title: Text(user.displayName?.isNotEmpty == true ? user.displayName! : 'My account'),
                subtitle: Text(user.email ?? ''),
              ),
              const Divider(),
              ListTile(
                leading: const Icon(Icons.bookmark_border),
                title: Text('Saved Deals (${saved.length})'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => context.push('/saved'),
              ),
              ListTile(
                leading: const Icon(Icons.logout),
                title: const Text('Sign out'),
                onTap: () => FirebaseAuth.instance.signOut(),
              ),
            ]),
    );
  }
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
