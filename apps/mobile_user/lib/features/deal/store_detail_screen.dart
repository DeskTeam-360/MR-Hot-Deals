import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/links.dart';
import '../../core/theme.dart';
import '../../data/catalog.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/gone_screen.dart';
import '../../widgets/slider_dots.dart';
import '../../widgets/store_links.dart';
import '../../widgets/store_marker.dart';
import '../promo/promo_screen.dart';
import '../membership/store_plans.dart';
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
  void initState() {
    super.initState();
    // For the business's statistics; a failure is nobody's problem.
    if (FirebaseAuth.instance.currentUser != null) {
      FirebaseFunctions.instance.httpsCallable('trackStoreView').call({'storeId': widget.storeId}).ignore();
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: CatalogBuilder(builder: (context, catalog) {
          final store = catalog.store(widget.storeId);
          if (store == null) return goneScreen(context, 'This store is no longer available.', icon: Icons.storefront);
          final deals = catalog.couponsOfStore(widget.storeId);
          final locations = catalog.locationsOf(widget.storeId);
          final shown = _allLocations ? locations : locations.take(1).toList();
          final actions = storeActions(store);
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
                            MemberPill(store.id),
                            if (store.premium) const Padding(padding: EdgeInsets.only(top: 4, bottom: 2), child: PremiumPill()),
                            if (store.tags.isNotEmpty) Text(store.tags.join(' • '), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                          ]),
                        ),
                      ]),
                      if (actions.isNotEmpty) ...[
                        const SizedBox(height: 12),
                        // Up to four buttons per row; more wrap onto the next row.
                        LayoutBuilder(builder: (context, box) {
                          final w = (box.maxWidth - 8 * 3) / 4;
                          return Wrap(spacing: 8, runSpacing: 8, children: [
                            for (final (icon, label, url) in actions)
                              SizedBox(
                                width: actions.length >= 4 ? w : (box.maxWidth - 8 * (actions.length - 1)) / actions.length,
                                child: Material(
                                  color: AppColors.redSoft,
                                  borderRadius: BorderRadius.circular(12),
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(12),
                                    onTap: () => openLink(context, url),
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 2),
                                      child: Column(children: [
                                        Icon(icon, color: AppColors.red),
                                        Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
                                      ]),
                                    ),
                                  ),
                                ),
                              ),
                          ]);
                        }),
                      ],
                    ]),
                  ),
                ),
                StorePlans(store: store),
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
            if (deals.isEmpty) const Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('No deals right now. Check back soon.', style: TextStyle(color: AppColors.muted))),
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
            SliderRow(
              height: 140,
              itemCount: images.length,
              itemWidth: 200,
              gap: 10,
              padding: EdgeInsets.zero,
              itemBuilder: (_, i) => ClipRRect(borderRadius: BorderRadius.circular(14), child: ImageBox(url: images[i], width: 200, height: 140)),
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
