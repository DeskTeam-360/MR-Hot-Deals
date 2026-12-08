import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../core/theme.dart';
import '../data/catalog.dart';
import 'brand_header.dart';

String distanceLabel(double? km) => km == null ? '' : '${(km * 0.621371).toStringAsFixed(1)} mi';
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
