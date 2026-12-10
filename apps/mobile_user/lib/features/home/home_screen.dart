import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/catalog.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/category_card.dart';
import '../../widgets/deal_cards.dart';
import '../../widgets/home_header.dart';

/// Home: header + sections arranged in the web admin ("App Home").
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final now = DateTime.now();
    final sections = [for (final s in ref.watch(homeSectionsProvider).value ?? HomeSection.defaults) if (s.isLiveAt(now)) s];
    return Scaffold(
      body: NestedScrollView(
        headerSliverBuilder: (_, _) => const [HomeHeaderSliver()],
        body: CatalogBuilder(
            builder: (context, catalog) {
              if (catalog.nearby().isEmpty) {
                return const EmptyState('No deals in this area yet. Try another area.');
              }
              final banners = [
                for (final s in sections)
                  if (s.type == 'banner' && (s.imageUrl ?? '').isNotEmpty) s.imageUrl!,
              ];
              var bannersShown = false;
              final children = <Widget>[];
              for (final s in sections) {
                if (s.type == 'banner') {
                  if (!bannersShown && banners.isNotEmpty) {
                    bannersShown = true;
                    children.add(BannerCarousel(urls: banners));
                  }
                  continue;
                }
                children.addAll(_section(context, catalog, s));
              }
              return ListView(padding: const EdgeInsets.only(bottom: 24), children: children);
            },
          ),
      ),
    );
  }

  Widget _title(String t, {String? sub, VoidCallback? onViewAll, bool hot = false}) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 22, 16, 12),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                if (hot) const Padding(padding: EdgeInsets.only(right: 6), child: Icon(Icons.local_fire_department, color: AppColors.red, size: 22)),
                Flexible(child: Text(t, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800))),
              ]),
              if (sub != null) Text(sub, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
            ]),
          ),
          if (onViewAll != null)
            TextButton(
              onPressed: onViewAll,
              style: TextButton.styleFrom(
                foregroundColor: AppColors.red,
                padding: EdgeInsets.zero,
                minimumSize: const Size(0, 24),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              child: const Row(mainAxisSize: MainAxisSize.min, children: [Text('View all'), Icon(Icons.arrow_forward, size: 16)]),
            ),
        ]),
      );

  Widget _row(Catalog catalog, List<Coupon> list) => SizedBox(
        height: 236,
        child: ListView.separated(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          scrollDirection: Axis.horizontal,
          itemCount: list.length,
          separatorBuilder: (_, _) => const SizedBox(width: 12),
          itemBuilder: (_, i) => HotDealCard(catalog: catalog, coupon: list[i]),
        ),
      );

  List<Widget> _section(BuildContext context, Catalog catalog, HomeSection s) {
    switch (s.type) {
      case 'campaign':
        final campaign = catalog.campaign(s.campaignId);
        if (campaign == null) return const [];
        final deals = catalog.byIds(campaign.couponIds);
        if (deals.isEmpty) return const [];
        return [
          _title(s.title, sub: s.subtitle, onViewAll: () => context.push('/promo/${campaign.id}')),
          if (campaign.bannerUrl != null)
            BannerCarousel(urls: [campaign.bannerUrl!], onTap: (_) => context.push('/promo/${campaign.id}')),
          const SizedBox(height: 12),
          _row(catalog, deals),
        ];
      case 'featured':
        final deals = catalog.byIds(s.couponIds);
        return deals.isEmpty ? const [] : [_title(s.title, hot: true, sub: s.subtitle), _row(catalog, deals)];
      case 'categories':
        if (catalog.categories.isEmpty) return const [];
        return [
          _title(s.title, sub: s.subtitle ?? 'Every way to save in your area'),
          CategoryGrid(categories: catalog.categories, countFor: (c) => catalog.couponsInCategory(c.id).length),
        ];
      case 'nearby':
        final deals = catalog.nearby();
        return [
          _title(s.title, hot: true, sub: s.subtitle ?? '${deals.length} live ${deals.length == 1 ? 'deal' : 'deals'} nearby', onViewAll: () => context.go('/near')),
          _row(catalog, deals.take(10).toList()),
        ];
      default:
        return const [];
    }
  }
}

/// Banner images in a swipeable carousel with dots.
class BannerCarousel extends StatefulWidget {
  const BannerCarousel({super.key, required this.urls, this.onTap});
  final List<String> urls;

  /// Called with the tapped banner's index; banners are not tappable when null.
  final void Function(int index)? onTap;

  @override
  State<BannerCarousel> createState() => _BannerCarouselState();
}

class _BannerCarouselState extends State<BannerCarousel> {
  final _controller = PageController(viewportFraction: 0.92);
  int _page = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 16),
        child: Column(children: [
          SizedBox(
            height: 150,
            child: PageView.builder(
              controller: _controller,
              itemCount: widget.urls.length,
              onPageChanged: (i) => setState(() => _page = i),
              itemBuilder: (_, i) => Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: GestureDetector(
                  onTap: widget.onTap == null ? null : () => widget.onTap!(i),
                  child: ClipRRect(borderRadius: BorderRadius.circular(18), child: ImageBox(url: widget.urls[i])),
                ),
              ),
            ),
          ),
          if (widget.urls.length > 1)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                for (var i = 0; i < widget.urls.length; i++)
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    width: i == _page ? 18 : 6,
                    height: 6,
                    decoration: BoxDecoration(color: i == _page ? AppColors.red : Colors.black12, borderRadius: BorderRadius.circular(3)),
                  ),
              ]),
            ),
        ]),
      );
}
