import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/payments.dart';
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
    } on PaymentFailed catch (e) {
      if (mounted) _say(e.message);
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
          onPressed = () => _run(() async {
                if (!Payments.available) {
                  _say('Card payments work in the mobile app.');
                  return;
                }
                if (await Payments.pay(c.id) && mounted) _say('Payment received. Your coupon is on its way to My Deals.');
              });
        }

        final where = [
          if (locations.isNotEmpty) locations.first.city,
          distanceLabel(catalog.distanceTo(c.storeId)),
        ].where((s) => s.isNotEmpty).join(' · ');
        Widget circle(IconData icon, VoidCallback onTap, {Color color = AppColors.ink}) => Material(
              color: Colors.white,
              shape: const CircleBorder(),
              child: InkWell(customBorder: const CircleBorder(), onTap: onTap, child: Padding(padding: const EdgeInsets.all(9), child: Icon(icon, size: 22, color: color))),
            );
        Widget heading(String t) => Padding(
              padding: const EdgeInsets.only(top: 18, bottom: 8),
              child: Text(t, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.muted, letterSpacing: 0.6)),
            );

        return Column(children: [
          Expanded(
            child: ListView(padding: EdgeInsets.zero, children: [
              Stack(children: [
                ImageBox(url: c.images.firstOrNull, height: 240),
                Positioned(
                  top: MediaQuery.paddingOf(context).top + 8, left: 12, right: 12,
                  child: Row(children: [
                    circle(Icons.arrow_back, () => context.canPop() ? context.pop() : context.go('/home')),
                    const Spacer(),
                    circle(saved ? Icons.favorite : Icons.favorite_border, toggleSave, color: AppColors.red),
                  ]),
                ),
                if (c.badges.isNotEmpty)
                  Positioned(left: 16, bottom: 12, child: Pill(c.badges.first.toUpperCase(), color: Colors.white, background: AppColors.red)),
              ]),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  if (store != null)
                    InkWell(
                      onTap: () => context.push('/store/${store.id}'),
                      child: Row(children: [
                        ClipRRect(borderRadius: BorderRadius.circular(8), child: ImageBox(url: store.logoUrl, width: 40, height: 40)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(store.name, style: const TextStyle(fontWeight: FontWeight.w800)),
                            if (where.isNotEmpty) Text(where, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                          ]),
                        ),
                        const Text('View business', style: TextStyle(color: AppColors.red, fontWeight: FontWeight.w700, fontSize: 13)),
                      ]),
                    ),
                  const SizedBox(height: 14),
                  Text(c.title, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
                  if (c.subtitle != null) Text(c.subtitle!, style: const TextStyle(color: AppColors.muted, fontSize: 15)),
                  if (c.conditions.isNotEmpty || c.cooldownDays != null) ...[
                    heading('DEAL CONDITIONS'),
                    Card(
                      margin: EdgeInsets.zero,
                      child: Column(children: [
                        for (final rule in c.conditions)
                          ListTile(dense: true, leading: const Icon(Icons.check_circle_outline, size: 20, color: AppColors.red), title: Text(rule)),
                        if (c.cooldownDays != null)
                          ListTile(
                            dense: true,
                            leading: const Icon(Icons.repeat, size: 20, color: AppColors.red),
                            title: Text('Redeemable once every ${c.cooldownDays} days'),
                            subtitle: const Text('From your last redemption'),
                          ),
                      ]),
                    ),
                  ],
                  if (locations.isNotEmpty) ...[
                    heading('PARTICIPATING LOCATIONS (${locations.length})'),
                    for (final l in locations) LocationTile(location: l),
                  ],
                ]),
              ),
            ]),
          ),
          Material(
            elevation: 8,
            color: Colors.white,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                child: Row(children: [
                  OutlinedButton.icon(
                    onPressed: toggleSave,
                    icon: Icon(saved ? Icons.favorite : Icons.favorite_border, size: 18),
                    label: Text(saved ? 'Saved' : 'Save'),
                    style: OutlinedButton.styleFrom(minimumSize: const Size(0, 50), foregroundColor: AppColors.red, side: const BorderSide(color: AppColors.red)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: FilledButton(
                      onPressed: _busy ? null : onPressed,
                      style: FilledButton.styleFrom(minimumSize: const Size(0, 50)),
                      child: _busy
                          ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                          : Text(label),
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ]);
      }),
    );
  }

  Future<void> _confirmRedeem(Coupon c, UserCoupon owned) async {
    final storeName = ref.read(data.catalogProvider).value?.store(c.storeId)?.name ?? '';
    final ok = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const CircleAvatar(radius: 32, backgroundColor: AppColors.redSoft, child: Icon(Icons.confirmation_number_outlined, color: AppColors.red, size: 30)),
            const SizedBox(height: 12),
            const Text('Ready to redeem?', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            const Text('Only redeem this deal when you\'re ready to pay and a staff member is present.', textAlign: TextAlign.center, style: TextStyle(color: AppColors.muted)),
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(color: AppColors.cream, borderRadius: BorderRadius.circular(12)),
              child: Row(children: [
                ClipRRect(borderRadius: BorderRadius.circular(8), child: ImageBox(url: c.images.firstOrNull, width: 44, height: 44)),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(c.title, style: const TextStyle(fontWeight: FontWeight.w800)),
                    Text(storeName, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                  ]),
                ),
              ]),
            ),
            if (c.cooldownDays != null) ...[
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(12)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('This deal can be used once every ${c.cooldownDays} days.', style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.red)),
                  Text('Your next redemption will be available ${c.cooldownDays} days after today.', style: const TextStyle(fontSize: 12)),
                ]),
              ),
            ],
            const SizedBox(height: 18),
            SizedBox(width: double.infinity, child: FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Confirm Redemption'))),
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Not Yet', style: TextStyle(color: AppColors.ink))),
          ]),
        ),
      ),
    );
    if (ok == true && mounted) context.push('/redeem/${owned.id}');
  }
}
