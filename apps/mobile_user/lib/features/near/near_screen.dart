import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

import '../../core/theme.dart';
import '../../data/search_scope.dart';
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

class _NearScreenState extends ConsumerState<NearScreen> with WidgetsBindingObserver {
  DealSort _sort = DealSort.nearest;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// Back from the phone's settings: look for the location again.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) ref.invalidate(positionProvider);
  }

  Future<void> _turnOnLocation() async {
    // Explain why before the system asks for the permission.
    if (await Geolocator.checkPermission() == LocationPermission.denied) {
      if (!mounted) return;
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          icon: const Icon(Icons.location_on, color: AppColors.red, size: 36),
          title: const Text('Find deals near you?'),
          content: const Text('Mr. Hot Deals uses your location to show the closest deals first. We only use it while the app is open.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Not now')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Allow')),
          ],
        ),
      );
      if (ok != true) return;
    }
    await ref.read(selectedAreaProvider.notifier).select(null);
    await ref.read(locationSharingProvider.notifier).set(true);
    ref.invalidate(positionProvider);
    // Nothing to ask for when the phone's switch is off or permission is blocked: open its settings.
    if (!await Geolocator.isLocationServiceEnabled()) {
      await Geolocator.openLocationSettings();
    } else if (await Geolocator.checkPermission() == LocationPermission.deniedForever) {
      await Geolocator.openAppSettings();
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: NestedScrollView(
          headerSliverBuilder: (_, _) => [HomeHeaderSliver(title: 'Near Me', searchScope: const SearchScope(hint: 'Search deals near you\u2026', nearestFirst: true))],
          body: CatalogBuilder(builder: (context, catalog) {
              final chosen = catalog.area != null; // a home area picked by hand wins over GPS
              final located = catalog.position != null && !chosen;
              final deals = applyFilter(catalog, DealFilter(sort: _sort), ref.watch(areasProvider).value ?? const []);
              final areaName = catalog.area?.name ?? 'your area';
              return ListView(padding: const EdgeInsets.fromLTRB(16, 16, 16, 24), children: [
                Card(
                  margin: EdgeInsets.zero,
                  color: (located || chosen) ? Colors.white : const Color(0xFFFFF4DC),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        const CircleAvatar(radius: 18, backgroundColor: Colors.white, child: Icon(Icons.near_me_outlined, color: AppColors.red, size: 20)),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(located ? 'Near My Location' : chosen ? 'Showing $areaName' : 'Location is off', style: const TextStyle(fontWeight: FontWeight.w800)),
                            Text(
                              located
                                  ? 'Sorted by distance from where you are now.'
                                  : chosen
                                      ? 'Deals in the area you picked.'
                                      : 'Turn on location to see the closest deals first.',
                              style: const TextStyle(fontSize: 12, color: AppColors.muted),
                            ),
                          ]),
                        ),
                      ]),
                      const SizedBox(height: 12),
                      Row(children: [
                        if (!located) ...[
                          Expanded(child: FilledButton(onPressed: _turnOnLocation, child: Text(chosen ? 'Use my location' : 'Turn on location'))),
                          const SizedBox(width: 10),
                        ],
                        Expanded(child: OutlinedButton(onPressed: () => showAreaSheet(context, ref), child: const Text('Change area', maxLines: 1, overflow: TextOverflow.ellipsis))),
                      ]),
                    ]),
                  ),
                ),
                const SizedBox(height: 18),
                Row(children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(located ? 'Closest deals to you' : chosen ? 'Deals in $areaName' : 'Popular deals', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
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
