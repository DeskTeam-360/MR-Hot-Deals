import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/repository.dart';
import '../../widgets/brand_header.dart';
import 'location_tile.dart';

class DealDetailScreen extends ConsumerWidget {
  const DealDetailScreen({super.key, required this.couponId});
  final String couponId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(dealsRepositoryProvider);
    final c = repo.coupon(couponId);
    final locs = repo.locationsForCoupon(c);
    // TODO: look up the user's wallet entry; for paid coupons start Stripe
    // PaymentSheet via the `createPaymentIntent` callable instead.
    final owned = repo.wallet().where((w) => w.couponId == c.id).firstOrNull;

    return Scaffold(
      appBar: BrandBar(actions: [
        IconButton(onPressed: () {}, icon: const Icon(Icons.bookmark_border)),
      ]),
      body: ListView(
        children: [
          ImageBox(url: c.images.firstOrNull, height: 180),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(c.title,
                    style: const TextStyle(
                        fontSize: 24, fontWeight: FontWeight.w800)),
                if (c.subtitle != null)
                  Text(c.subtitle!,
                      style: const TextStyle(color: AppColors.muted)),
                const SizedBox(height: 12),
                if (c.conditions.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.redSoft,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(children: [
                      for (final rule in c.conditions)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 3),
                          child: Row(children: [
                            const Icon(Icons.check_circle_outline,
                                size: 16, color: AppColors.red),
                            const SizedBox(width: 8),
                            Expanded(child: Text(rule)),
                          ]),
                        ),
                    ]),
                  ),
                const SizedBox(height: 16),
                Text('Participating Locations (${locs.length})',
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                for (final l in locs) LocationTile(location: l),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () => owned == null
                      ? _acquire(context, c)
                      : _confirmRedeem(context, c, owned),
                  child: Text(owned != null
                      ? 'Redeem Now'
                      : c.isFree
                          ? 'Claim Deal'
                          : 'Buy for \$${(c.price / 100).toStringAsFixed(2)}'),
                ),
                const SizedBox(height: 10),
                OutlinedButton(onPressed: () {}, child: const Text('Save Deal')),
              ],
            ),
          ),
        ],
      ),
    );
  }

  void _acquire(BuildContext context, Coupon c) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(c.isFree
          ? 'TODO: call claimCoupon function'
          : 'TODO: Stripe PaymentSheet via createPaymentIntent'),
    ));
  }

  Future<void> _confirmRedeem(
      BuildContext context, Coupon c, UserCoupon owned) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        icon: const CircleAvatar(
          radius: 30,
          backgroundColor: AppColors.redSoft,
          child: Icon(Icons.confirmation_number_outlined,
              color: AppColors.red, size: 30),
        ),
        title: const Text('Ready to redeem?'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text(
            'Only redeem this deal when you\'re ready to pay and a staff '
            'member is present.',
            textAlign: TextAlign.center,
          ),
          if (c.cooldownDays != null) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.redSoft,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                'This deal can be used once every ${c.cooldownDays} days.',
                textAlign: TextAlign.center,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ]),
        actions: [
          FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Confirm Redemption')),
          const SizedBox(height: 8),
          OutlinedButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Not Yet')),
        ],
        actionsOverflowDirection: VerticalDirection.down,
        actionsAlignment: MainAxisAlignment.center,
      ),
    );
    if (ok == true && context.mounted) context.push('/redeem/${owned.id}');
  }
}
