import 'package:flutter/material.dart';

import '../../core/links.dart';
import '../../core/theme.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';
import 'location_tile.dart';

class StoreDetailScreen extends StatelessWidget {
  const StoreDetailScreen({super.key, required this.storeId});
  final String storeId;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const BrandBar(),
        body: CatalogBuilder(builder: (context, catalog) {
          final store = catalog.store(storeId);
          if (store == null) return const EmptyState('This store is no longer available.', icon: Icons.storefront);
          final deals = catalog.couponsOfStore(storeId);
          final locations = catalog.locationsOf(storeId);
          final actions = [
            if (store.phone != null) (Icons.call, 'Call', 'tel:${store.phone!.replaceAll(RegExp(r'[^0-9+]'), '')}'),
            if (store.website != null) (Icons.public, 'Website', webUrl(store.website!)),
            if (store.menuUrl != null) (Icons.description, 'Menu', webUrl(store.menuUrl!)),
            if (store.instagram != null) (Icons.camera_alt_outlined, 'Instagram', webUrl(store.instagram!)),
          ];
          return ListView(children: [
            ImageBox(url: store.coverImages.firstOrNull, height: 190, icon: Icons.storefront),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  ClipRRect(borderRadius: BorderRadius.circular(10), child: ImageBox(url: store.logoUrl, width: 56, height: 56)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(store.name, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                      if (store.tags.isNotEmpty) Text(store.tags.join(' • '), style: const TextStyle(color: AppColors.muted)),
                    ]),
                  ),
                ]),
                const SizedBox(height: 12),
                if (actions.isNotEmpty)
                  Row(children: [
                    for (final (icon, label, url) in actions)
                      Expanded(
                        child: Card(
                          color: AppColors.redSoft,
                          elevation: 0,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(12),
                            onTap: () => openLink(context, url),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(vertical: 10),
                              child: Column(children: [
                                Icon(icon, color: AppColors.red),
                                Text(label, style: const TextStyle(fontSize: 11)),
                              ]),
                            ),
                          ),
                        ),
                      ),
                  ]),
                for (final l in locations) LocationTile(location: l),
                const SizedBox(height: 16),
                Text('Available Hot Deals (${deals.length})', style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                for (final d in deals) DealRow(catalog: catalog, coupon: d, showStore: false),
              ]),
            ),
          ]);
        }),
      );
}
