import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/catalog.dart';
import '../../data/providers.dart' as data;
import '../../widgets/brand_header.dart';

/// One campaign ("promotion") and the deals in it.
class PromoScreen extends StatelessWidget {
  const PromoScreen({super.key, required this.campaignId});
  final String campaignId;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: CatalogBuilder(builder: (context, catalog) {
          final campaign = catalog.campaign(campaignId);
          if (campaign == null) return const EmptyState('This promotion has ended.');
          final deals = catalog.byIds(campaign.couponIds);
          return ListView(padding: EdgeInsets.zero, children: [
            Container(
              height: 230,
              padding: EdgeInsets.fromLTRB(16, MediaQuery.paddingOf(context).top + 10, 16, 20),
              decoration: BoxDecoration(
                gradient: const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF7A1010), Color(0xFF3B0606)]),
                image: campaign.bannerUrl == null
                    ? null
                    : DecorationImage(image: NetworkImage(campaign.bannerUrl!), fit: BoxFit.cover, colorFilter: const ColorFilter.mode(Color(0x99000000), BlendMode.darken)),
              ),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                IconButton(
                  onPressed: () => context.canPop() ? context.pop() : context.go('/home'),
                  icon: const Icon(Icons.arrow_back),
                  style: IconButton.styleFrom(backgroundColor: Colors.white),
                ),
                const Spacer(),
                Text(campaign.title, style: const TextStyle(color: Colors.white, fontSize: 28, fontWeight: FontWeight.w800)),
              ]),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${deals.length} ${deals.length == 1 ? 'deal' : 'deals'} in this promotion', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                const SizedBox(height: 10),
                for (final c in deals) PromoDealCard(catalog: catalog, coupon: c),
              ]),
            ),
          ]);
        }),
      );
}

/// Card with thumbnail, store, title and a "View Deal" button + heart.
class PromoDealCard extends ConsumerWidget {
  const PromoDealCard({super.key, required this.catalog, required this.coupon});
  final Catalog catalog;
  final Coupon coupon;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final store = catalog.store(coupon.storeId);
    final saved = (ref.watch(data.savedDealsProvider).value ?? const <String>[]).contains(coupon.id);
    final signedIn = ref.watch(data.authProvider).value != null;
    final locations = catalog.locationsFor(coupon);
    final where = [store?.name ?? '', if (locations.isNotEmpty) locations.first.city].where((s) => s.isNotEmpty).join(' · ');
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          ClipRRect(borderRadius: BorderRadius.circular(12), child: ImageBox(url: coupon.images.firstOrNull ?? store?.logoUrl, width: 84, height: 96)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(where, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
              Text(coupon.title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              if (coupon.subtitle != null) Text(coupon.subtitle!, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
              const SizedBox(height: 8),
              Row(children: [
                Expanded(
                  child: FilledButton(
                    onPressed: () => context.push('/deal/${coupon.id}'),
                    style: FilledButton.styleFrom(minimumSize: const Size(0, 38)),
                    child: const Text('View Deal'),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton(
                  onPressed: () => signedIn ? data.Actions.toggleSaved(coupon.id, saved) : context.push('/login'),
                  icon: Icon(saved ? Icons.favorite : Icons.favorite_border, color: AppColors.red),
                  style: IconButton.styleFrom(side: const BorderSide(color: Colors.black12)),
                ),
              ]),
            ]),
          ),
        ]),
      ),
    );
  }
}
