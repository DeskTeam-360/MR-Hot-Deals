import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';

/// The user's wallet: claimed / purchased coupons.
class CouponsScreen extends ConsumerWidget {
  const CouponsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final signedIn = ref.watch(authProvider).value != null;
    final wallet = ref.watch(walletProvider);
    return Scaffold(
      appBar: const BrandBar(showBack: false),
      body: !signedIn
          ? EmptyState('Sign in to see your coupons.',
              action: FilledButton(onPressed: () => context.push('/login'), child: const Text('Sign in')))
          : wallet.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (_, _) => const EmptyState('Could not load your coupons.'),
              data: (list) => list.isEmpty
                  ? const EmptyState('No coupons yet. Claim a deal to see it here.')
                  : ListView(padding: const EdgeInsets.all(12), children: [for (final w in list) _WalletTile(w)]),
            ),
    );
  }
}

class _WalletTile extends ConsumerWidget {
  const _WalletTile(this.entry);
  final UserCoupon entry;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final coupon = ref.watch(couponDocProvider(entry.couponId)).value;
    final store = ref.watch(catalogProvider).value?.store(entry.storeId);
    final active = entry.status == UserCouponStatus.active;
    return Card(
      color: Colors.white,
      child: ListTile(
        leading: ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: ImageBox(url: coupon?.images.firstOrNull, width: 52, height: 52),
        ),
        title: Text(coupon?.title ?? 'Coupon', style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Text(store?.name ?? ''),
        trailing: active ? const Pill('Active') : Pill(entry.status.name, color: AppColors.muted, background: AppColors.surface),
        onTap: () => context.push('/deal/${entry.couponId}'),
      ),
    );
  }
}
