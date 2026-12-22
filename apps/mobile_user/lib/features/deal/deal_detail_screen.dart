import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../membership/store_plans.dart';
import '../../core/theme.dart';
import '../../data/membership.dart';
import '../../data/payments.dart';
import '../../data/providers.dart' as data;
import '../../widgets/brand_header.dart';
import '../../widgets/gone_screen.dart';
import '../../widgets/deal_cards.dart';
import '../../widgets/store_marker.dart';
import 'location_tile.dart';

class DealDetailScreen extends ConsumerStatefulWidget {
  const DealDetailScreen({super.key, required this.couponId});
  final String couponId;

  @override
  ConsumerState<DealDetailScreen> createState() => _DealDetailScreenState();
}

class _DealDetailScreenState extends ConsumerState<DealDetailScreen> {
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    // For the business's deal statistics; a failure is nobody's problem.
    if (ref.read(data.authProvider).value != null) {
      FirebaseFunctions.instance.httpsCallable('trackDealView').call({'couponId': widget.couponId}).ignore();
    }
  }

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
    final needsMembership = ref.watch(membershipRequiredProvider);
    final saved = (ref.watch(data.savedDealsProvider).value ?? const []).contains(widget.couponId);
    final wallet = ref.watch(data.walletProvider).value ?? const <UserCoupon>[];
    final mine = wallet.where((w) => w.couponId == widget.couponId).toList();
    final owned = mine.where((w) => w.status == UserCouponStatus.active).firstOrNull;
    final past = owned == null ? mine.where((w) => w.status == UserCouponStatus.redeemed || w.status == UserCouponStatus.expired).firstOrNull : null;

    void toggleSave() => signedIn ? _run(() => data.Actions.toggleSaved(widget.couponId, saved)) : context.push('/login');

    return Scaffold(
      body: CatalogBuilder(builder: (context, catalog) {
        // Owned deals stay visible even after they leave the public catalog.
        final c = catalog.coupon(widget.couponId) ?? ref.watch(data.couponDocProvider(widget.couponId)).value;
        if (c == null) return goneScreen(context, 'This deal is no longer available.');
        if (c.status == CouponStatus.paused && owned == null) return goneScreen(context, 'This deal is paused right now.');
        // Ended or leaving deals can't be bought any more; people who hold one can still use it.
        if (c.status != CouponStatus.published && c.status != CouponStatus.paused && owned == null) {
          return goneScreen(context, 'This deal is no longer available.');
        }
        final store = catalog.store(c.storeId);
        final locations = catalog.locationsFor(c);
        final waiting = owned?.nextAvailableAt != null && owned!.nextAvailableAt!.isAfter(DateTime.now());

        final needsStorePlan = c.memberPlanIds.isNotEmpty && !c.memberPlanIds.contains(activePlanOf(ref.watch(data.userDocProvider).value, c.storeId));

        final isMember = ref.watch(storeSubsProvider)[c.storeId]?.active ?? false;
        final memberPrice = c.memberPrice != null && c.memberPrice! >= 50 && c.memberPrice! < c.price ? c.memberPrice : null;

        String label;
        VoidCallback? onPressed;
        if (!signedIn) {
          label = c.isFree ? 'Sign in to claim' : 'Sign in to buy';
          onPressed = () => context.push('/login');
        } else if (owned != null) {
          final next = owned.nextAvailableAt;
          label = waiting ? 'Available again ${next!.month}/${next.day}' : 'Redeem Now';
          onPressed = waiting ? null : () => _confirmRedeem(c, owned);
        } else if (past != null && !(c.buyAgain && !c.isFree)) {
          label = past.status == UserCouponStatus.redeemed ? 'Already redeemed' : 'Expired';
          onPressed = null;
        } else if (c.nonMembersOnly && isMember) {
          label = 'For non-members only';
          onPressed = null;
        } else if (needsStorePlan) {
          label = 'Members only \u00b7 see plans';
          onPressed = () => context.push('/store/${c.storeId}');
        } else if (needsMembership) {
          label = 'Become a member to ${c.isFree ? 'claim' : 'buy'}';
          onPressed = () => context.push('/membership');
        } else if (c.isFree) {
          label = 'Claim Deal';
          onPressed = () => _run(() async {
                await data.Actions.claim(c.id);
                if (mounted) _say('Added to your coupons.');
              });
        } else {
          label = past != null ? 'Buy again for ${isMember && memberPrice != null ? '\$${(memberPrice / 100).toStringAsFixed(2)}' : priceLabel(c)}' : isMember && memberPrice != null ? 'Buy for \$${(memberPrice / 100).toStringAsFixed(2)} \u00b7 member price' : 'Buy for ${priceLabel(c)}';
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
                  if (signedIn) ...[
                    _statusBanner(c, owned: owned, past: past, saved: saved, waiting: waiting),
                    const SizedBox(height: 14),
                  ],
                  if (store != null)
                    InkWell(
                      onTap: () => context.push('/store/${store.id}'),
                      child: Row(children: [
                        ClipRRect(borderRadius: BorderRadius.circular(8), child: ImageBox(url: store.logoUrl, width: 40, height: 40)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [
                              Flexible(child: Text(store.name, style: const TextStyle(fontWeight: FontWeight.w800))),
                              if (store.premium) ...[const SizedBox(width: 6), const PremiumPill()],
                              const SizedBox(width: 6),
                              MemberPill(store.id),
                            ]),
                            if (where.isNotEmpty) Text(where, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                          ]),
                        ),
                        const Text('View business', style: TextStyle(color: AppColors.red, fontWeight: FontWeight.w700, fontSize: 13)),
                      ]),
                    ),
                  const SizedBox(height: 14),
                  Text(c.title, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
                  if (c.subtitle != null || (c.minSpend ?? 0) > 0)
                    Text(c.subtitle ?? 'With the purchase of \$${((c.minSpend ?? 0) / 100).toStringAsFixed(c.minSpend! % 100 == 0 ? 0 : 2)} or more.',
                        style: const TextStyle(color: AppColors.muted, fontSize: 15)),
                  if (c.saving > 0)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text('Worth \$${(c.faceValue! / 100).toStringAsFixed(2)} \u00b7 you save \$${(c.saving / 100).toStringAsFixed(2)}',
                          style: const TextStyle(color: Color(0xFF1F7A45), fontWeight: FontWeight.w700)),
                    ),
                  if (memberPrice != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text('\u2605 Member price \$${(memberPrice / 100).toStringAsFixed(2)}${isMember ? ' (yours)' : ''}',
                          style: const TextStyle(color: Color(0xFF1F7A45), fontWeight: FontWeight.w800)),
                    ),
                  if (c.conditions.isNotEmpty || c.cooldownDays != null || weekdayLabel(c) != null || c.usage != 'any' || !c.combinable || (c.minSpend ?? 0) > 0) ...[
                    heading('DEAL CONDITIONS'),
                    Card(
                      margin: EdgeInsets.zero,
                      child: Column(children: [
                        for (final rule in c.conditions)
                          ListTile(dense: true, leading: const Icon(Icons.check_circle_outline, size: 20, color: AppColors.red), title: Text(rule)),
                        if (weekdayLabel(c) != null)
                          ListTile(
                            dense: true,
                            leading: const Icon(Icons.calendar_today_outlined, size: 20, color: AppColors.red),
                            title: Text(_daysText(c)),
                          ),
                        if ((c.minSpend ?? 0) > 0)
                          ListTile(
                            dense: true,
                            leading: const Icon(Icons.receipt_long_outlined, size: 20, color: AppColors.red),
                            title: Text('Minimum spend \$${(c.minSpend! / 100).toStringAsFixed(c.minSpend! % 100 == 0 ? 0 : 2)}'),
                          ),
                        if (c.cooldownDays != null)
                          ListTile(
                            dense: true,
                            leading: const Icon(Icons.repeat, size: 20, color: AppColors.red),
                            title: Text('Redeemable once every ${c.cooldownDays} days'),
                            subtitle: const Text('From your last redemption'),
                          ),
                        if (c.usage != 'any')
                          ListTile(
                            dense: true,
                            leading: Icon(c.usage == 'takeout' ? Icons.takeout_dining_outlined : Icons.restaurant, size: 20, color: AppColors.red),
                            title: Text(switch (c.usage) { 'dineIn' => 'Dine-in only', 'takeout' => 'Takeout only', _ => 'Dine-in or takeout' }),
                          ),
                        if (!c.combinable)
                          const ListTile(
                            dense: true,
                            leading: Icon(Icons.block, size: 20, color: AppColors.red),
                            title: Text('Cannot be combined with any other offer.'),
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

  static String _daysText(Coupon c) {
    const full = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    final days = ({...c.allowedWeekdays}.where((d) => d >= 1 && d <= 7).toList()..sort()).map((d) => full[d - 1]).toList();
    return days.length == 1 ? '${days.first} only' : '${days.sublist(0, days.length - 1).join(', ')} and ${days.last} only';
  }

  static String _md(DateTime d) => '${d.month}/${d.day}';

  /// What this deal is to the buyer right now: in the wallet, redeemed, expired or just saved.
  Widget _statusBanner(Coupon c, {UserCoupon? owned, UserCoupon? past, required bool saved, required bool waiting}) {
    const green = Color(0xFF1F7A45);
    IconData icon;
    Color color;
    String title;
    String? sub;
    if (owned != null) {
      icon = Icons.confirmation_number_outlined;
      color = AppColors.red;
      title = 'In your wallet';
      sub = waiting
          ? 'Available again ${_md(owned.nextAvailableAt!)}.'
          : owned.redeemedAt != null
              ? 'Last used ${_md(owned.redeemedAt!)}. Ready to redeem again.'
              : 'Ready to redeem at any participating location.';
    } else if (past != null && past.status == UserCouponStatus.redeemed) {
      icon = Icons.check_circle;
      color = green;
      title = past.redeemedAt == null ? 'Redeemed' : 'Redeemed ${_md(past.redeemedAt!)}';
      sub = c.saving > 0 ? 'You saved \$${(c.saving / 100).toStringAsFixed(2)} on this deal.' : null;
    } else if (past != null) {
      icon = Icons.timer_off_outlined;
      color = AppColors.muted;
      title = 'Expired';
      sub = 'This coupon was not used in time.';
    } else if (saved) {
      icon = Icons.favorite;
      color = AppColors.red;
      title = 'Saved for later';
      sub = c.isFree ? 'Claim it when you are ready.' : 'Buy it when you are ready.';
    } else {
      return const SizedBox.shrink();
    }
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: color.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(12)),
      child: Row(children: [
        Icon(icon, color: color),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: TextStyle(fontWeight: FontWeight.w800, color: color)),
            if (sub != null) Text(sub, style: const TextStyle(fontSize: 12, color: AppColors.ink)),
          ]),
        ),
      ]),
    );
  }

  Future<void> _confirmRedeem(Coupon c, UserCoupon owned) async {
    final storeName = ref.read(data.catalogProvider).value?.store(c.storeId)?.name ?? '';
    final ok = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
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
      ),
    );
    if (ok == true && mounted) context.push('/redeem/${owned.id}');
  }
}
