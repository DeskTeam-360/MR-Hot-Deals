import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/membership.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/red_header.dart';

/// Every membership the buyer holds. Each one opens its own page.
class MyMembershipsScreen extends ConsumerWidget {
  const MyMembershipsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final subs = liveStoreSubs(ref.watch(userDocProvider).value);
    final stores = ref.watch(storesProvider).value ?? const <Store>[];
    final platform = ref.watch(membershipProvider);
    final showPlatform = platform.active || ref.watch(membershipConfigProvider).value?.enabled == true;

    Widget row(String title, String subtitle, String route) => Card(
          margin: const EdgeInsets.only(bottom: 10),
          child: ListTile(
            leading: const Icon(Icons.workspace_premium_outlined, color: AppColors.red),
            title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
            subtitle: Text(subtitle),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push(route),
          ),
        );

    return Scaffold(
      body: Column(children: [
        const RedHeader(title: 'My memberships', back: true),
        Expanded(
          child: subs.isEmpty && !showPlatform
              ? const EmptyState('You have no memberships yet. Join one from a business page.')
              : ListView(padding: const EdgeInsets.all(16), children: [
                  if (showPlatform) row('Mr. Hot Deals', platform.active ? 'Active' : 'Not a member yet', '/membership'),
                  for (final e in subs.entries)
                    row(
                      stores.where((s) => s.id == e.key).firstOrNull?.name ?? 'Business',
                      '${e.value['planName'] ?? 'Member'} \u00b7 ${membershipState(e.value)}',
                      '/memberships/${e.key}',
                    ),
                ]),
        ),
      ]),
    );
  }
}
