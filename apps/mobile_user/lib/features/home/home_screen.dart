import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/catalog.dart';
import '../../data/providers.dart';
import '../../data/push.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';

/// Home: header + sections arranged in the web admin ("App Home").
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final sections = ref.watch(homeSectionsProvider).value ?? HomeSection.defaults;
    return Scaffold(
      body: Column(children: [
        const _Header(),
        Expanded(
          child: CatalogBuilder(
            builder: (context, catalog) {
              if (catalog.nearby().isEmpty) {
                return const EmptyState('No deals in this area yet. Try another area.');
              }
              return ListView(
                padding: const EdgeInsets.only(bottom: 24),
                children: [for (final s in sections) ..._section(context, catalog, s)],
              );
            },
          ),
        ),
      ]),
    );
  }

  List<Widget> _section(BuildContext context, Catalog catalog, HomeSection s) {
    Widget title(String t) => Padding(
          padding: const EdgeInsets.fromLTRB(16, 18, 16, 10),
          child: Text(t, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
        );
    Widget row(List<Coupon> list) => SizedBox(
          height: 190,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            scrollDirection: Axis.horizontal,
            itemCount: list.length,
            separatorBuilder: (_, _) => const SizedBox(width: 10),
            itemBuilder: (_, i) => DealTile(catalog: catalog, coupon: list[i], width: 180),
          ),
        );
    Widget banner(String url) => Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: AspectRatio(aspectRatio: 3, child: ImageBox(url: url)),
          ),
        );

    switch (s.type) {
      case 'banner':
        return s.imageUrl == null || s.imageUrl!.isEmpty ? const [] : [banner(s.imageUrl!)];
      case 'campaign':
        final campaign = catalog.campaign(s.campaignId);
        if (campaign == null) return const [];
        final deals = catalog.byIds(campaign.couponIds);
        if (deals.isEmpty) return const [];
        return [title(s.title), if (campaign.bannerUrl != null) banner(campaign.bannerUrl!), const SizedBox(height: 10), row(deals)];
      case 'featured':
        final deals = catalog.byIds(s.couponIds);
        return deals.isEmpty ? const [] : [title(s.title), row(deals)];
      case 'categories':
        if (catalog.categories.isEmpty) return const [];
        return [
          title(s.title),
          SizedBox(
            height: 40,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                for (final c in catalog.categories)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ActionChip(label: Text(c.name), onPressed: () => context.push('/category/${c.id}')),
                  ),
              ],
            ),
          ),
        ];
      case 'nearby':
        final deals = catalog.nearby();
        return [
          title(s.title),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            padding: const EdgeInsets.symmetric(horizontal: 16),
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                maxCrossAxisExtent: 240, mainAxisSpacing: 12, crossAxisSpacing: 12, childAspectRatio: 0.85),
            itemCount: deals.length,
            itemBuilder: (_, i) => DealTile(catalog: catalog, coupon: deals[i]),
          ),
        ];
      default:
        return const [];
    }
  }
}

class _Header extends ConsumerWidget {
  const _Header();

  Future<void> _pickArea(BuildContext context, WidgetRef ref) async {
    final areas = ref.read(areasProvider).value ?? const <Area>[];
    final picked = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListView(shrinkWrap: true, children: [
          ListTile(leading: const Icon(Icons.public), title: const Text('All areas'), onTap: () => Navigator.pop(ctx, '')),
          for (final a in areas)
            ListTile(leading: const Icon(Icons.place_outlined), title: Text(a.name), onTap: () => Navigator.pop(ctx, a.id)),
        ]),
      ),
    );
    if (picked == null) return;
    final id = picked.isEmpty ? null : picked;
    await ref.read(selectedAreaProvider.notifier).select(id);
    await Push.setArea(id);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final areaId = ref.watch(selectedAreaProvider);
    final area = (ref.watch(areasProvider).value ?? const <Area>[]).where((a) => a.id == areaId).firstOrNull;
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(16, MediaQuery.paddingOf(context).top + 14, 16, 16),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [AppColors.redDark, AppColors.red],
        ),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Wordmark(size: 32),
        InkWell(
          onTap: () => _pickArea(context, ref),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 10),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              const Icon(Icons.place, color: Colors.white, size: 18),
              const SizedBox(width: 4),
              Text(area?.name ?? 'All areas', style: const TextStyle(color: Colors.white)),
              const Icon(Icons.keyboard_arrow_down, color: Colors.white),
            ]),
          ),
        ),
        TextField(
          readOnly: true,
          onTap: () => context.push('/search'),
          decoration: InputDecoration(
            hintText: 'Search places or deals',
            prefixIcon: const Icon(Icons.search),
            filled: true,
            fillColor: Colors.white,
            contentPadding: EdgeInsets.zero,
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(30), borderSide: BorderSide.none),
          ),
        ),
      ]),
    );
  }
}
