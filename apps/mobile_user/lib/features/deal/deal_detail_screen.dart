import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/providers.dart' as data;
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';
import 'location_tile.dart';

class DealDetailScreen extends ConsumerStatefulWidget {
  const DealDetailScreen({super.key, required this.couponId});
  final String couponId;

  @override
  ConsumerState<DealDetailScreen> createState() => _DealDetailScreenState();
}

class _DealDetailScreenState extends ConsumerState<DealDetailScreen> {
  bool _busy = false;

  void _say(String message) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));

  Future<void> _run(Future<void> Function() action) async {
    setState(() => _busy = true);
    try {
      await action();
    } on FirebaseFunctionsException catch (e) {
      if (mounted) _say(e.message ?? 'Something went wrong.');
    } catch (_) {
      if (mounted) _say('Something went wrong. Please try again.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final signedIn = ref.watch(data.authProvider).value != null;
    final saved = (ref.watch(data.savedDealsProvider).value ?? const []).contains(widget.couponId);
    final wallet = ref.watch(data.walletProvider).value ?? const <UserCoupon>[];
    final owned = wallet.where((w) => w.couponId == widget.couponId && w.status == UserCouponStatus.active).firstOrNull;

    void toggleSave() => signedIn ? _run(() => data.Actions.toggleSaved(widget.couponId, saved)) : context.push('/login');

    return Scaffold(
      appBar: BrandBar(actions: [
        IconButton(onPressed: toggleSave, icon: Icon(saved ? Icons.bookmark : Icons.bookmark_border)),
      ]),
      body: CatalogBuilder(builder: (context, catalog) {
        // Owned deals stay visible even after they leave the public catalog.
        final c = catalog.coupon(widget.couponId) ?? ref.watch(data.couponDocProvider(widget.couponId)).value;
        if (c == null) return const EmptyState('This deal is no longer available.');
        final store = catalog.store(c.storeId);
        final locations = catalog.locationsFor(c);
        final waiting = owned?.nextAvailableAt != null && owned!.nextAvailableAt!.isAfter(DateTime.now());

        String label;
        VoidCallback? onPressed;
        if (!signedIn) {
          label = c.isFree ? 'Sign in to claim' : 'Sign in to buy';
          onPressed = () => context.push('/login');
        } else if (owned != null) {
          final next = owned.nextAvailableAt;
          label = waiting ? 'Available again ${next!.month}/${next.day}' : 'Redeem Now';
          onPressed = waiting ? null : () => _confirmRedeem(c, owned);
        } else if (c.isFree) {
          label = 'Claim Deal';
          onPressed = () => _run(() async {
                await data.Actions.claim(c.id);
                if (mounted) _say('Added to your coupons.');
              });
        } else {
          label = 'Buy for ${priceLabel(c)}';
          onPressed = () => _say('Card payments are coming soon.');
        }

        return ListView(children: [
          ImageBox(url: c.images.firstOrNull, height: 210),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (store != null)
                InkWell(
                  onTap: () => context.push('/store/${store.id}'),
                  child: Text('${store.name}  ›', style: const TextStyle(color: AppColors.red, fontWeight: FontWeight.w700)),
                ),
              Text(c.title, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
              if (c.subtitle != null) Text(c.subtitle!, style: const TextStyle(color: AppColors.muted)),
              const SizedBox(height: 12),
              if (c.conditions.isNotEmpty)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(12)),
                  child: Column(children: [
                    for (final rule in c.conditions)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 3),
                        child: Row(children: [
                          const Icon(Icons.check_circle_outline, size: 16, color: AppColors.red),
                          const SizedBox(width: 8),
                          Expanded(child: Text(rule)),
                        ]),
                      ),
                  ]),
                ),
              if (locations.isNotEmpty) ...[
                const SizedBox(height: 16),
                Text('Participating Locations (${locations.length})', style: const TextStyle(fontWeight: FontWeight.w700)),
                for (final l in locations) LocationTile(location: l),
              ],
              const SizedBox(height: 16),
              FilledButton(
                onPressed: _busy ? null : onPressed,
                child: _busy
                    ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(label),
              ),
              const SizedBox(height: 10),
              OutlinedButton(onPressed: toggleSave, child: Text(saved ? 'Saved ✓' : 'Save Deal')),
            ]),
          ),
        ]);
      }),
    );
  }

  Future<void> _confirmRedeem(Coupon c, UserCoupon owned) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        icon: const CircleAvatar(
          radius: 30,
          backgroundColor: AppColors.redSoft,
          child: Icon(Icons.confirmation_number_outlined, color: AppColors.red, size: 30),
        ),
        title: const Text('Ready to redeem?'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('Only redeem this deal when you\'re ready to pay and a staff member is present.',
              textAlign: TextAlign.center),
          if (c.cooldownDays != null) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(12)),
              child: Text('This deal can be used once every ${c.cooldownDays} days.',
                  textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w700)),
            ),
          ],
          const SizedBox(height: 20),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Confirm Redemption')),
          const SizedBox(height: 8),
          OutlinedButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Not Yet')),
        ]),
      ),
    );
    if (ok == true && mounted) context.push('/redeem/${owned.id}');
  }
}
