import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/catalog.dart';
import '../../data/providers.dart';
import '../../data/search_scope.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';
import '../../widgets/home_header.dart';
import '../../widgets/store_marker.dart';

/// Stores with live deals on OpenStreetMap, filterable by category.
/// NOTE: the public OSM tile server has a strict usage policy; switch to a
/// commercial tile provider before launch.
class MapsScreen extends ConsumerStatefulWidget {
  const MapsScreen({super.key});

  @override
  ConsumerState<MapsScreen> createState() => _MapsScreenState();
}

class _MapsScreenState extends ConsumerState<MapsScreen> {
  final _map = MapController();
  String? _categoryId;
  StoreLocation? _selected;
  final _search = TextEditingController();
  String _query = '';
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  /// Pins that pass the category chip and the search text.
  List<StoreLocation> _pinsFor(Catalog catalog) {
    bool inCategory(String storeId) {
      if (_categoryId == null) return true;
      final s = catalog.store(storeId);
      return (s?.categoryIds.contains(_categoryId) ?? false) ||
          catalog.couponsOfStore(storeId).any((c) => c.categoryIds.contains(_categoryId));
    }

    bool matchesQuery(String storeId) {
      if (_query.isEmpty) return true;
      final s = catalog.store(storeId);
      final q = _query.toLowerCase();
      return (s != null && '${s.name} ${s.tags.join(' ')}'.toLowerCase().contains(q)) ||
          catalog.couponsOfStore(storeId).any((c) => catalog.matches(c, _query));
    }
    return catalog.locations
        .where((l) => l.hasCoordinates && catalog.store(l.storeId) != null && inCategory(l.storeId) && matchesQuery(l.storeId))
        .toList();
  }

  void _onSearch(String text) {
    setState(() => _query = text.trim());
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), () {
      final catalog = ref.read(catalogProvider).value;
      if (!mounted || catalog == null) return;
      final pins = _pinsFor(catalog);
      if (pins.isEmpty) return;
      if (pins.length == 1) {
        _map.move(LatLng(pins.first.lat, pins.first.lng), 15);
      } else {
        _map.fitCamera(CameraFit.coordinates(
          coordinates: [for (final p in pins) LatLng(p.lat, p.lng)],
          padding: const EdgeInsets.fromLTRB(40, 80, 40, 200),
          maxZoom: 15,
        ));
      }
    });
  }

  LatLng _center(Catalog catalog, List<StoreLocation> pins) {
    final me = catalog.position;
    if (catalog.area != null) return LatLng(catalog.area!.lat, catalog.area!.lng);
    if (me != null) return LatLng(me.lat, me.lng);
    if (pins.isNotEmpty) return LatLng(pins.first.lat, pins.first.lng);
    return const LatLng(33.72, -116.29);
  }

  Widget _chip(String label, bool selected, VoidCallback onTap) => Padding(
        padding: const EdgeInsets.only(right: 8),
        child: InkWell(
          borderRadius: BorderRadius.circular(30),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
            decoration: BoxDecoration(
              color: selected ? AppColors.red : Colors.white,
              borderRadius: BorderRadius.circular(30),
              border: Border.all(color: selected ? AppColors.red : Colors.black12),
            ),
            child: Text(label, style: TextStyle(fontWeight: FontWeight.w600, color: selected ? Colors.white : AppColors.ink)),
          ),
        ),
      );

  Marker _marker(Catalog catalog, StoreLocation l, bool isSelected) {
    final store = catalog.store(l.storeId);
    final custom = store != null && hasCustomPin(store);
    return Marker(
      point: LatLng(l.lat, l.lng),
      width: custom ? StorePin.widthFor(isSelected) : (isSelected ? 46 : 36),
      height: custom ? StorePin.heightFor(isSelected) : (isSelected ? 60 : 48),
      alignment: Alignment.topCenter,
      child: GestureDetector(
        onTap: () => setState(() => _selected = l),
        child: custom ? StorePin(store: store, selected: isSelected) : Image.asset('assets/brand/pin.png', fit: BoxFit.contain),
      ),
    );
  }

  Widget _preview(Catalog catalog, StoreLocation l) {
    final store = catalog.store(l.storeId)!;
    final deals = catalog.couponsOfStore(store.id);
    final deal = deals.firstOrNull;
    final dist = distanceLabel(catalog.distanceTo(store.id));
    return GestureDetector(
      onTap: () => context.push('/store/${store.id}'),
      child: Card(
      margin: const EdgeInsets.all(12),
      clipBehavior: Clip.antiAlias,
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        Stack(children: [
          ImageBox(url: deal?.images.firstOrNull ?? store.coverImages.firstOrNull ?? store.logoUrl, height: 110),
          Positioned(
            top: 8, right: 8,
            child: Material(
              color: Colors.white,
              shape: const CircleBorder(),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: () => setState(() => _selected = null),
                child: const Padding(padding: EdgeInsets.all(6), child: Icon(Icons.close, size: 18)),
              ),
            ),
          ),
        ]),
        Padding(
          padding: const EdgeInsets.all(12),
          child: Row(children: [
            ClipRRect(borderRadius: BorderRadius.circular(8), child: ImageBox(url: store.logoUrl, width: 40, height: 40)),
            const SizedBox(width: 10),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Flexible(child: Text(store.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800))),
                  if (store.premium) ...[const SizedBox(width: 6), const PremiumPill()],
                ]),
                if (deal != null) Text(deal.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.red, fontWeight: FontWeight.w700, fontSize: 13)),
                Text([l.city, dist].where((s) => s.isNotEmpty).join(' · '), style: const TextStyle(fontSize: 12, color: AppColors.muted)),
              ]),
            ),
            FilledButton(
              onPressed: () => context.push('/store/${store.id}'),
              style: FilledButton.styleFrom(minimumSize: const Size(0, 40), padding: const EdgeInsets.symmetric(horizontal: 14)),
              child: const Text('View store'),
            ),
          ]),
        ),
      ]),
    ));
  }

  /// Pan the map to the newly chosen area (or back to the user / first pin).
  void _recentre() {
    final catalog = ref.read(catalogProvider).value;
    if (catalog == null) return;
    final pins = catalog.locations.where((l) => l.hasCoordinates).toList();
    _map.move(_center(catalog, pins), 11);
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(selectedAreaProvider, (_, _) => WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _recentre();
        }));
    return Scaffold(
        body: Column(children: [
          HomeHeader(
            title: 'Map',
            compact: true,
            searchScope: const SearchScope(hint: 'Search businesses on the map\u2026'),
            searchController: _search,
            onSearchChanged: _onSearch,
          ),
          Expanded(
            child: CatalogBuilder(builder: (context, catalog) {
              final pins = _pinsFor(catalog);
              final me = catalog.position;
              final selected = _selected != null && pins.any((p) => p.id == _selected!.id) ? _selected : null;
              final businesses = pins.map((p) => p.storeId).toSet().length;
              return Column(children: [
                SizedBox(
                  height: 56,
                  child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10), children: [
                    _chip('All deals', _categoryId == null, () => setState(() => _categoryId = null)),
                    for (final c in catalog.categories) _chip(c.name, _categoryId == c.id, () => setState(() => _categoryId = c.id)),
                  ]),
                ),
                Expanded(
                  child: Stack(children: [
                    FlutterMap(
                      mapController: _map,
                                      options: MapOptions(initialCenter: _center(catalog, pins), initialZoom: 11, onTap: (_, _) => setState(() => _selected = null)),
                      children: [
                        TileLayer(urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', userAgentPackageName: 'com.mrhotdeals.app'),
                        MarkerLayer(markers: [
                          if (me != null) Marker(point: LatLng(me.lat, me.lng), child: const Icon(Icons.my_location, color: Colors.blue)),
                          for (final l in pins)
                            _marker(catalog, l, selected?.id == l.id),
                        ]),
                        const RichAttributionWidget(attributions: [TextSourceAttribution('OpenStreetMap contributors')]),
                      ],
                    ),
                    Positioned(
                      left: 12, top: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20), boxShadow: const [BoxShadow(blurRadius: 4, color: Colors.black12)]),
                        child: Text(_query.isEmpty ? '$businesses ${businesses == 1 ? 'business' : 'businesses'}' : businesses == 0 ? 'No businesses match "$_query"' : '$businesses ${businesses == 1 ? 'match' : 'matches'} for "$_query"', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
                      ),
                    ),
                    Positioned(
                      right: 12, top: 8,
                      child: Material(
                        color: Colors.white,
                        elevation: 2,
                        shape: const CircleBorder(),
                        child: IconButton(
                          icon: const Icon(Icons.my_location, color: AppColors.red),
                          onPressed: () => _map.move(_center(catalog, pins), 12),
                        ),
                      ),
                    ),
                    if (selected != null) Positioned(left: 0, right: 0, bottom: 0, child: _preview(catalog, selected)),
                  ]),
                ),
              ]);
            }),
          ),
        ]),
      );
  }
}
