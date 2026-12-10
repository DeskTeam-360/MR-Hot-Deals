import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/catalog.dart';
import '../../data/deal_filter.dart';
import '../../data/providers.dart';
import '../../data/search_scope.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';
import '../../widgets/home_header.dart';
import '../../widgets/sheets.dart';
import '../../widgets/slider_dots.dart';

/// Deals of one category, or of any filter picked in the Filters sheet.
class CategoryDealsScreen extends ConsumerStatefulWidget {
  const CategoryDealsScreen({super.key, this.categoryId, this.initialFilter});
  final String? categoryId;
  final DealFilter? initialFilter;

  @override
  ConsumerState<CategoryDealsScreen> createState() => _CategoryDealsScreenState();
}

class _CategoryDealsScreenState extends ConsumerState<CategoryDealsScreen> {
  late DealFilter _filter = widget.initialFilter ?? DealFilter(categoryIds: {if (widget.categoryId != null) widget.categoryId!});

  static const _sortPhrase = {
    DealSort.nearest: 'nearest first',
    DealSort.newest: 'newest first',
    DealSort.popular: 'most popular',
    DealSort.expiring: 'expiring soonest',
  };

  Future<void> _openFilters() async {
    final picked = await showFilterSheet(context, ref, _filter);
    if (picked != null) setState(() => _filter = picked);
  }

  String _title(Catalog catalog) {
    if (_filter.categoryIds.isEmpty) return 'All deals';
    if (_filter.categoryIds.length > 1) return 'Filtered deals';
    return catalog.categories.where((c) => c.id == _filter.categoryIds.first).firstOrNull?.name ?? 'Deals';
  }

  @override
  Widget build(BuildContext context) {
    final catalog = ref.watch(catalogProvider).value;
    final areas = ref.watch(areasProvider).value ?? const <Area>[];
    final name = catalog == null ? 'all deals' : _title(catalog);
    final scope = SearchScope(
      hint: name == 'All deals' || name == 'Filtered deals' ? 'Search these deals\u2026' : 'Search in $name\u2026',
      pool: (c) => applyFilter(c, _filter, areas),
    );
    return Scaffold(
        body: NestedScrollView(
          headerSliverBuilder: (_, _) => [HomeHeaderSliver(onFilters: _openFilters, searchScope: scope)],
          body: CatalogBuilder(builder: (context, catalog) {
              final areas = ref.watch(areasProvider).value ?? const <Area>[];
              final deals = applyFilter(catalog, _filter, areas);
              final title = _title(catalog);
              // Slider = deals the admin pinned to this category; the list below follows the buyer's sort.
              final category = _filter.categoryIds.length == 1
                  ? catalog.categories.where((c) => c.id == _filter.categoryIds.first).firstOrNull
                  : null;
              final featured = category == null ? const <Coupon>[] : catalog.byIds(category.featuredCouponIds);
              final pinned = {for (final c in featured) c.id};
              final rest = deals.where((c) => !pinned.contains(c.id)).toList();
              return ListView(padding: const EdgeInsets.only(bottom: 24), children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
                  child: Row(children: [
                    IconButton(
                      onPressed: () => context.canPop() ? context.pop() : context.go('/home'),
                      icon: const Icon(Icons.arrow_back),
                      style: IconButton.styleFrom(backgroundColor: Colors.white, side: const BorderSide(color: Colors.black12)),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                        Text('${deals.length} ${deals.length == 1 ? 'deal' : 'deals'} · ${_sortPhrase[_filter.sort]}',
                            style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                      ]),
                    ),
                    OutlinedButton.icon(
                      onPressed: () async {
                        final s = await showSortSheet(context, title: title, current: _filter.sort);
                        if (s != null) setState(() => _filter = _filter.copyWith(sort: s));
                      },
                      icon: const Icon(Icons.swap_vert, size: 18),
                      label: const Text('Sort'),
                      style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40), foregroundColor: AppColors.ink, side: const BorderSide(color: Colors.black26)),
                    ),
                  ]),
                ),
                if (deals.isEmpty)
                  const Padding(padding: EdgeInsets.only(top: 48), child: EmptyState('No deals match. Try changing the filters.', icon: Icons.filter_alt_off))
                else ...[
                  if (featured.isNotEmpty)
                    SliderRow(
                      height: 170,
                      itemCount: featured.length,
                      itemWidth: 280,
                      itemBuilder: (_, i) => _FeaturedCard(catalog: catalog, coupon: featured[i]),
                    ),
                  for (final c in rest)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                      child: HotDealCard(catalog: catalog, coupon: c, width: double.infinity),
                    ),
                ],
              ]);
            }),
        ),
      );
  }
}

class _FeaturedCard extends StatelessWidget {
  const _FeaturedCard({required this.catalog, required this.coupon});
  final Catalog catalog;
  final Coupon coupon;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: 280,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: InkWell(
            onTap: () => context.push('/deal/${coupon.id}'),
            child: Stack(fit: StackFit.expand, children: [
              ImageBox(url: coupon.images.firstOrNull ?? catalog.store(coupon.storeId)?.logoUrl),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Colors.transparent, Color(0xB3000000)]),
                ),
              ),
              Positioned(
                left: 14, right: 14, bottom: 12,
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                  Text(catalog.store(coupon.storeId)?.name ?? '', maxLines: 1, overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600)),
                  Text(coupon.title, maxLines: 2, overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800)),
                ]),
              ),
            ]),
          ),
        ),
      );
}
