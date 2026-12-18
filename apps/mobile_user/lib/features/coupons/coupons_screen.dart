import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/red_header.dart';
import 'feedback.dart';
import '../membership/store_plans.dart';

/// My Deals: saved + ready-to-redeem, redeemed, expired.
class CouponsScreen extends ConsumerStatefulWidget {
  const CouponsScreen({super.key});

  @override
  ConsumerState<CouponsScreen> createState() => _CouponsScreenState();
}

class _CouponsScreenState extends ConsumerState<CouponsScreen> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final signedIn = ref.watch(authProvider).value != null;
    final wallet = ref.watch(walletProvider).value ?? const <UserCoupon>[];
    final savedIds = ref.watch(savedDealsProvider).value ?? const <String>[];
    // A deal that was deleted (or never existed) must not leave a title-less "Deal" row behind.
    bool exists(String id) {
      final c = ref.watch(couponDocProvider(id));
      // Missing doc, or one the buyer can no longer read (unpublished/removed), counts as gone.
      if (c.hasError) return false;
      // Still loading counts as not there yet, so a removed deal never flashes as an empty row.
      return c.value != null;
    }

    final active = wallet.where((w) => w.status == UserCouponStatus.active && exists(w.couponId)).toList();
    // Reusable coupons stay active after use; they count as redeemed too.
    final redeemed = wallet.where((w) => (w.status == UserCouponStatus.redeemed || w.redeemedAt != null) && exists(w.couponId)).toList();
    final expired = wallet.where((w) => w.status == UserCouponStatus.expired && exists(w.couponId)).toList();
    final ownedIds = active.map((w) => w.couponId).toSet();
    final saved = savedIds.where((id) => !ownedIds.contains(id) && exists(id)).toList();
    final savings = ref.watch(totalSavingsProvider);
    final counts = [active.length + saved.length, redeemed.length, expired.length];

    Widget tab(int i, String label) => Expanded(
          child: GestureDetector(
            onTap: () => setState(() => _tab = i),
            child: Container(
              padding: const EdgeInsets.symmetric(vertical: 10),
              decoration: BoxDecoration(color: _tab == i ? Colors.white : Colors.transparent, borderRadius: BorderRadius.circular(20)),
              child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                Text(label, style: TextStyle(fontWeight: FontWeight.w700, color: _tab == i ? AppColors.ink : AppColors.muted)),
                const SizedBox(width: 6),
                Text('${counts[i]}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
              ]),
            ),
          ),
        );

    final rows = <Widget>[
      if (_tab == 0) ...[
        for (final w in active) _Row(couponId: w.couponId, storeId: w.storeId, note: 'Ready to redeem', accent: true, rateId: w.redeemedAt == null ? null : w.id),
        for (final id in saved) _Row(couponId: id, note: 'Saved'),
      ],
      if (_tab == 1) for (final w in redeemed) _Row(couponId: w.couponId, storeId: w.storeId, note: w.redeemedAt == null ? 'Redeemed' : 'Redeemed ${_short(w.redeemedAt!)}', showSaving: true, rateId: w.id),
      if (_tab == 2) for (final w in expired) _Row(couponId: w.couponId, storeId: w.storeId, note: 'Expired'),
    ];

    return Scaffold(
      body: Column(children: [
        RedHeader(
          title: 'My Deals',
          child: Padding(
            padding: const EdgeInsets.fromLTRB(4, 14, 4, 0),
            child: Card(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text('DEALS REDEEMED', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 0.8, color: Color(0xFF1F7A45))),
                      Text('${redeemed.length}', style: const TextStyle(fontSize: 34, fontWeight: FontWeight.w800, color: Color(0xFF1F7A45))),
                      Text(savings > 0 ? 'You\u2019ve saved \$${(savings / 100).toStringAsFixed(2)}' : 'Redeem a deal to start saving',
                          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF1F7A45))),
                    ]),
                  ),
                  const Icon(Icons.trending_up, color: Color(0xFF1F7A45), size: 32),
                ]),
              ),
            ),
          ),
        ),
        if (!signedIn)
          Expanded(
            child: EmptyState('Sign in to see your deals.',
                action: FilledButton(onPressed: () => context.push('/login'), child: const Text('Sign in'))),
          )
        else ...[
          Container(
            margin: const EdgeInsets.fromLTRB(16, 16, 16, 4),
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.06), borderRadius: BorderRadius.circular(24)),
            child: Row(children: [tab(0, 'Active'), tab(1, 'Redeemed'), tab(2, 'Expired')]),
          ),
          Expanded(
            child: rows.isEmpty
                ? EmptyState(['No active deals yet. Get a deal or tap the heart to keep it here.', 'Nothing redeemed yet.', 'No expired deals.'][_tab])
                : ListView(padding: const EdgeInsets.all(16), children: rows),
          ),
        ],
      ]),
    );
  }

  static String _short(DateTime d) {
    const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '${m[d.month - 1]} ${d.day}';
  }
}

class _Row extends ConsumerWidget {
  const _Row({required this.couponId, this.storeId, required this.note, this.accent = false, this.showSaving = false, this.rateId});
  final String? rateId;
  final String couponId;
  final String? storeId;
  final String note;
  final bool accent;
  final bool showSaving;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final coupon = ref.watch(couponDocProvider(couponId)).value;
    final catalog = ref.watch(catalogProvider).value;
    final store = catalog?.store(storeId ?? coupon?.storeId ?? '');
    // The catalog hides trashed or closed stores, so an owned coupon without a store can't be redeemed.
    final gone = accent && catalog != null && store == null;
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Column(children: [ListTile(
        contentPadding: const EdgeInsets.all(12),
        leading: ClipRRect(borderRadius: BorderRadius.circular(10), child: ImageBox(url: coupon?.images.firstOrNull ?? store?.logoUrl, width: 56, height: 56)),
        title: Text(coupon?.title ?? 'Deal', style: const TextStyle(fontWeight: FontWeight.w800)),
        subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(store?.name ?? '', style: const TextStyle(fontSize: 12)),
          if (store != null) MemberPill(store.id),
          Text(gone ? 'Store unavailable' : note, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: accent && !gone ? AppColors.red : AppColors.muted)),
          if (showSaving && (coupon?.saving ?? 0) > 0)
            Text('You saved \$${(coupon!.saving / 100).toStringAsFixed(2)}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF1F7A45))),
        ]),
        onTap: () => context.push('/deal/$couponId'),
      ),
        if (rateId != null) FeedbackStrip(userCouponId: rateId!),
      ]),
    );
  }
}
