import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/links.dart';
import '../../core/theme.dart';
import '../../data/catalog.dart';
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
          return ListView(padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 24), children: [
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
                ..._body(context, catalog, store, locations, shown, deals),
              ]),
            ),
          ]);
        }),
      );

  /// The sections under the header, in the order the merchant chose. Locations and
  /// deals are always there; the merchant's own sections are shown while they are live.
  List<Widget> _body(BuildContext context, Catalog catalog, Store store, List<StoreLocation> locations, List<StoreLocation> shown, List<Coupon> deals) {
    final now = DateTime.now();
    bool live(Map<String, dynamic> s) {
      if (s['enabled'] == false) return false;
      final start = DateTime.tryParse('${s['startAt'] ?? ''}'), end = DateTime.tryParse('${s['endAt'] ?? ''}');
      return (start == null || !now.isBefore(start)) && (end == null || now.isBefore(end));
    }

    final plan = [
      for (final s in store.pageSections)
        if (s['type'] == 'locations' || s['type'] == 'deals' || live(s)) s,
    ];
    for (final fixed in ['locations', 'deals']) {
      if (!plan.any((s) => s['type'] == fixed)) plan.add({'type': fixed});
    }

    Widget heading(String t) => Padding(padding: const EdgeInsets.only(top: 18, bottom: 10), child: Text(t, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)));
    final out = <Widget>[];
    for (final s in plan) {
      final title = (s['title'] as String?)?.trim() ?? '';
      switch (s['type']) {
        case 'locations':
          out.addAll([
            const SizedBox(height: 8),
            for (final l in shown) LocationTile(location: l),
            if (locations.length > 1)
              Center(
                child: TextButton(
                  onPressed: () => setState(() => _allLocations = !_allLocations),
                  child: Text(_allLocations ? 'Show fewer locations' : 'View all ${locations.length} locations', style: const TextStyle(color: AppColors.red, fontWeight: FontWeight.w700)),
                ),
              ),
          ]);
        case 'deals':
          out.addAll([
            heading('Available Hot Deals (${deals.length})'),
            for (final d in deals) PromoDealCard(catalog: catalog, coupon: d),
          ]);
        case 'about':
          final text = (s['text'] as String?)?.trim() ?? '';
          if (text.isEmpty) continue;
          out.addAll([
            heading(title.isEmpty ? 'About' : title),
            Text(text, style: const TextStyle(height: 1.4, color: AppColors.ink)),
          ]);
        case 'featured':
          final picked = catalog.byIds([for (final id in (s['couponIds'] as List? ?? const [])) '$id']);
          if (picked.isEmpty) continue;
          out.addAll([
            heading(title.isEmpty ? 'Featured' : title),
            for (final d in picked) PromoDealCard(catalog: catalog, coupon: d),
          ]);
        case 'gallery':
          final images = [for (final u in (s['images'] as List? ?? const [])) '$u'];
          if (images.isEmpty) continue;
          out.addAll([
            heading(title.isEmpty ? 'Photos' : title),
            SizedBox(
              height: 140,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: images.length,
                separatorBuilder: (_, _) => const SizedBox(width: 10),
                itemBuilder: (_, i) => ClipRRect(borderRadius: BorderRadius.circular(14), child: ImageBox(url: images[i], width: 200, height: 140)),
              ),
            ),
          ]);
        case 'banner':
          final url = s['imageUrl'] as String?;
          if (url == null || url.isEmpty) continue;
          final link = (s['link'] as String?)?.trim() ?? '';
          out.addAll([
            const SizedBox(height: 16),
            GestureDetector(
              onTap: link.isEmpty
                  ? null
                  : () => link.contains('.') || link.startsWith('http') ? openLink(context, webUrl(link)) : context.push('/deal/$link'),
              child: ClipRRect(borderRadius: BorderRadius.circular(16), child: AspectRatio(aspectRatio: 3, child: ImageBox(url: url))),
            ),
          ]);
      }
    }
    return out;
  }
}
