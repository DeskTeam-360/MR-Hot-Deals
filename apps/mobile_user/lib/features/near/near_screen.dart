import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme.dart';
import '../../data/deal_filter.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';
import '../../widgets/home_header.dart';
import '../../widgets/sheets.dart';

/// Deals around the buyer: by location when shared, else around the home area.
class NearScreen extends ConsumerStatefulWidget {
  const NearScreen({super.key});

  @override
  ConsumerState<NearScreen> createState() => _NearScreenState();
}

class _NearScreenState extends ConsumerState<NearScreen> {
  DealSort _sort = DealSort.nearest;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: NestedScrollView(
          headerSliverBuilder: (_, _) => const [HomeHeaderSliver(title: 'Near Me')],
          body: CatalogBuilder(builder: (context, catalog) {
              final located = catalog.position != null && catalog.area == null;
              final deals = applyFilter(catalog, DealFilter(sort: _sort), ref.watch(areasProvider).value ?? const []);
              final areaName = catalog.area?.name ?? 'your area';
              return ListView(padding: const EdgeInsets.fromLTRB(16, 16, 16, 24), children: [
                Card(
                  margin: EdgeInsets.zero,
                  color: located ? Colors.white : const Color(0xFFFFF4DC),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        const CircleAvatar(radius: 18, backgroundColor: Colors.white, child: Icon(Icons.near_me_outlined, color: AppColors.red, size: 20)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(located ? 'Near My Location' : 'Location is off', style: const TextStyle(fontWeight: FontWeight.w800)),
                            Text(
                              located ? 'Sorted by distance from where you are now.' : 'Showing popular deals in your home area, $areaName.',
                              style: const TextStyle(fontSize: 12, color: AppColors.muted),
                            ),
                          ]),
                        ),
                      ]),
                      const SizedBox(height: 12),
                      Row(children: [
                        if (!located) ...[
                          Expanded(child: FilledButton(onPressed: () async {
                            await ref.read(selectedAreaProvider.notifier).select(null);
                            ref.invalidate(positionProvider);
                          }, child: const Text('Turn on location'))),
                          const SizedBox(width: 10),
                        ],
                        Expanded(child: OutlinedButton(onPressed: () => showAreaSheet(context, ref), child: Text(located ? 'Change area' : 'Change home area'))),
                      ]),
                    ]),
                  ),
                ),
                const SizedBox(height: 18),
                Row(children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(located ? 'Closest deals to you' : 'Deals in your home area', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                      Text('${deals.length} ${deals.length == 1 ? 'deal' : 'deals'} · every category', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                    ]),
                  ),
                  OutlinedButton(
                    onPressed: () async {
                      final s = await showSortSheet(context, title: 'deals', current: _sort);
                      if (s != null) setState(() => _sort = s);
                    },
                    style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40), foregroundColor: AppColors.ink, side: const BorderSide(color: Colors.black26)),
                    child: const Text('Sort'),
                  ),
                ]),
                if (deals.isEmpty)
                  const Padding(padding: EdgeInsets.only(top: 40), child: EmptyState('No deals in this area yet. Try another area.'))
                else
                  for (final c in deals)
                    Padding(padding: const EdgeInsets.only(top: 14), child: HotDealCard(catalog: catalog, coupon: c, width: double.infinity)),
              ]);
            }),
        ),
      );
}
