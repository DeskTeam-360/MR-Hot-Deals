import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/links.dart';
import '../../core/theme.dart';
import '../../widgets/brand_header.dart';
import '../promo/promo_screen.dart';
import 'location_tile.dart';

class StoreDetailScreen extends StatefulWidget {
  const StoreDetailScreen({super.key, required this.storeId});
  final String storeId;

  @override
  State<StoreDetailScreen> createState() => _StoreDetailScreenState();
}

class _StoreDetailScreenState extends State<StoreDetailScreen> {
  bool _allLocations = false;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: CatalogBuilder(builder: (context, catalog) {
          final store = catalog.store(widget.storeId);
          if (store == null) return const EmptyState('This store is no longer available.', icon: Icons.storefront);
          final deals = catalog.couponsOfStore(widget.storeId);
          final locations = catalog.locationsOf(widget.storeId);
          final shown = _allLocations ? locations : locations.take(1).toList();
          final actions = [
            if (store.phone != null) (Icons.call, 'Call', 'tel:${store.phone!.replaceAll(RegExp(r'[^0-9+]'), '')}'),
            if (store.website != null) (Icons.public, 'Website', webUrl(store.website!)),
            if (store.menuUrl != null) (Icons.description_outlined, 'View Menu', webUrl(store.menuUrl!)),
            if (store.instagram != null) (Icons.camera_alt_outlined, 'Instagram', webUrl(store.instagram!)),
          ];
          return ListView(padding: EdgeInsets.zero, children: [
            Stack(children: [
              ImageBox(url: store.coverImages.firstOrNull, height: 200, icon: Icons.storefront),
              Positioned(
                top: MediaQuery.paddingOf(context).top + 8, left: 12,
                child: Material(
                  color: Colors.white,
                  shape: const CircleBorder(),
                  child: IconButton(onPressed: () => context.canPop() ? context.pop() : context.go('/home'), icon: const Icon(Icons.arrow_back)),
                ),
              ),
            ]),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Card(
                  margin: EdgeInsets.zero,
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(children: [
                      Row(children: [
                        ClipRRect(borderRadius: BorderRadius.circular(10), child: ImageBox(url: store.logoUrl, width: 60, height: 60)),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(store.name, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                            if (store.tags.isNotEmpty) Text(store.tags.join(' • '), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                          ]),
                        ),
                      ]),
                      if (actions.isNotEmpty) ...[
                        const SizedBox(height: 12),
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
                                      Text(label, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
                                    ]),
                                  ),
                                ),
                              ),
                            ),
                        ]),
                      ],
                    ]),
                  ),
                ),
                const SizedBox(height: 8),
                for (final l in shown) LocationTile(location: l),
                if (locations.length > 1)
                  Center(
                    child: TextButton(
                      onPressed: () => setState(() => _allLocations = !_allLocations),
                      child: Text(_allLocations ? 'Show fewer locations' : 'View all ${locations.length} locations', style: const TextStyle(color: AppColors.red, fontWeight: FontWeight.w700)),
                    ),
                  ),
                const SizedBox(height: 12),
                Text('Available Hot Deals (${deals.length})', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                const SizedBox(height: 10),
                for (final d in deals) PromoDealCard(catalog: catalog, coupon: d),
              ]),
            ),
          ]);
        }),
      );
}
