import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../core/theme.dart';
import '../data/catalog.dart';
import '../data/providers.dart' as data;
import 'brand_header.dart';

String distanceLabel(double? km) => km == null ? '' : '${(km * 0.621371).toStringAsFixed(1)} mi';
/// "One-time" / "Every 7 days" label for a deal's reuse rule; null when it has none.
String? repeatLabel(Coupon c) {
  if (c.oneTimeOnly) return 'One-time';
  final d = c.cooldownDays;
  if (d == null || d <= 0) return null;
  return d == 1 ? 'Every day' : 'Every $d days';
}

/// "MONDAY ONLY", "MON, FRI ONLY"; null when the deal works every day.
String? weekdayLabel(Coupon c) {
  const full = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  final days = ({...c.allowedWeekdays}.where((d) => d >= 1 && d <= 7).toList()..sort());
  if (days.isEmpty || days.length == 7) return null;
  if (days.length == 1) return '${full[days.first - 1].toUpperCase()} ONLY';
  return '${days.map((d) => full[d - 1].substring(0, 3).toUpperCase()).join(', ')} ONLY';
}

String priceLabel(Coupon c) => c.isFree ? 'Free' : '\$${(c.price / 100).toStringAsFixed(2)}';

/// Square-ish card used in grids and horizontal rows.
class DealTile extends StatelessWidget {
  const DealTile({super.key, required this.catalog, required this.coupon, this.width});
  final Catalog catalog;
  final Coupon coupon;
  final double? width;

  @override
  Widget build(BuildContext context) {
    final store = catalog.store(coupon.storeId);
    return SizedBox(
      width: width,
      child: Card(
        margin: EdgeInsets.zero,
        color: Colors.white,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => context.push('/deal/${coupon.id}'),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(child: ImageBox(url: coupon.images.firstOrNull ?? store?.logoUrl)),
            Padding(
              padding: const EdgeInsets.all(8),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(store?.name ?? '', maxLines: 1, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                Text(coupon.title, maxLines: 1, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                Text([priceLabel(coupon), distanceLabel(catalog.distanceTo(coupon.storeId))].where((s) => s.isNotEmpty).join(' • '),
                    style: const TextStyle(fontSize: 11, color: AppColors.red, fontWeight: FontWeight.w600)),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}

/// Large photo card of the redesigned Home ("Explore Hot Deals").
class HotDealCard extends ConsumerWidget {
  const HotDealCard({super.key, required this.catalog, required this.coupon, this.width = 270});
  final Catalog catalog;
  final Coupon coupon;
  final double width;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final store = catalog.store(coupon.storeId);
    final locations = catalog.locationsFor(coupon);
    final saved = (ref.watch(data.savedDealsProvider).value ?? const []).contains(coupon.id);
    final signedIn = ref.watch(data.authProvider).value != null;
    // Full-width cards (vertical lists) put the deal title first; sorting already covers distance.
    final wide = width == double.infinity;
    final where = [
      if (locations.isNotEmpty) locations.first.city,
      distanceLabel(catalog.distanceTo(coupon.storeId)),
    ].where((s) => s.isNotEmpty).join(' · ');
    return SizedBox(
      width: width,
      child: Card(
        margin: EdgeInsets.zero,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => context.push('/deal/${coupon.id}'),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Stack(children: [
              ImageBox(url: coupon.images.firstOrNull ?? store?.logoUrl, height: wide ? 170 : 130),
              if ((!wide && locations.length > 1) || repeatLabel(coupon) != null || weekdayLabel(coupon) != null)
                Positioned(
                  left: 10, top: 10,
                  child: Wrap(spacing: 6, runSpacing: 4, children: [
                    if (weekdayLabel(coupon) != null) Pill(weekdayLabel(coupon)!, color: Colors.white, background: AppColors.red),
                    if (!wide && locations.length > 1) Pill('${locations.length} locations', color: AppColors.ink, background: Colors.white),
                    if (repeatLabel(coupon) != null) Pill(repeatLabel(coupon)!, color: Colors.white, background: AppColors.red),
                  ]),
                ),
              Positioned(
                right: 8, top: 8,
                child: Material(
                  color: Colors.white,
                  shape: const CircleBorder(),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: () => signedIn ? data.Actions.toggleSaved(coupon.id, saved) : context.push('/login'),
                    child: Padding(
                      padding: const EdgeInsets.all(6),
                      child: Icon(saved ? Icons.favorite : Icons.favorite_border, size: 18, color: AppColors.red),
                    ),
                  ),
                ),
              ),
            ]),
            Padding(
              padding: const EdgeInsets.all(10),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(wide ? 10 : 8),
                  child: ImageBox(url: store?.logoUrl, width: wide ? 48 : 36, height: wide ? 48 : 36),
                ),
                SizedBox(width: wide ? 12 : 10),
                Expanded(
                  child: wide
                      ? Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(locations.length > 1 ? '${store?.name ?? ''} - ${locations.length} Locations' : store?.name ?? '',
                              maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                          Text(coupon.title, maxLines: 2, overflow: TextOverflow.ellipsis,
                              style: const TextStyle(color: Color(0xFF4A4A4A), fontWeight: FontWeight.w500, fontSize: 15)),
                        ])
                      : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(store?.name ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800)),
                          Text(coupon.title, maxLines: 2, overflow: TextOverflow.ellipsis,
                              style: const TextStyle(color: AppColors.red, fontWeight: FontWeight.w700, fontSize: 13)),
                          if (where.isNotEmpty) Text(where, style: const TextStyle(fontSize: 11, color: AppColors.muted)),
                        ]),
                ),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}

/// Wide row with photo, used on store pages and lists.
class DealRow extends StatelessWidget {
  const DealRow({super.key, required this.catalog, required this.coupon, this.showStore = true});
  final Catalog catalog;
  final Coupon coupon;
  final bool showStore;

  @override
  Widget build(BuildContext context) => Card(
        color: Colors.white,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => context.push('/deal/${coupon.id}'),
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Row(children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: ImageBox(url: coupon.images.firstOrNull, width: 96, height: 76),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  if (showStore)
                    Text(catalog.store(coupon.storeId)?.name ?? '',
                        style: const TextStyle(fontSize: 11, color: AppColors.muted)),
                  Text(coupon.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                  if (coupon.subtitle != null)
                    Text(coupon.subtitle!, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12)),
                  const SizedBox(height: 6),
                  Wrap(spacing: 4, runSpacing: 4, children: [Pill(priceLabel(coupon)), for (final b in coupon.badges) Pill(b)]),
                ]),
              ),
              const Icon(Icons.chevron_right, color: AppColors.red),
            ]),
          ),
        ),
      );
}
