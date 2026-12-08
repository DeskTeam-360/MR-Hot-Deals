import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/catalog.dart';
import '../../widgets/brand_header.dart';

/// Stores with live deals on OpenStreetMap.
/// NOTE: the public OSM tile server has a strict usage policy; switch to a
/// commercial tile provider before launch.
class MapsScreen extends StatelessWidget {
  const MapsScreen({super.key});

  void _preview(BuildContext context, Catalog catalog, StoreLocation l) {
    final store = catalog.store(l.storeId)!;
    final open = l.isOpenAt(DateTime.now());
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListTile(
          contentPadding: const EdgeInsets.all(16),
          leading: ClipRRect(borderRadius: BorderRadius.circular(8), child: ImageBox(url: store.logoUrl, width: 56, height: 56)),
          title: Text(store.name, style: const TextStyle(fontWeight: FontWeight.w700)),
          subtitle: Text([
            l.fullAddress,
            if (open != null) open ? 'Open now' : 'Closed',
            '${catalog.couponsOfStore(store.id).length} deals',
          ].join('\n')),
          trailing: const Icon(Icons.chevron_right),
          onTap: () {
            Navigator.pop(ctx);
            context.push('/store/${store.id}');
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const BrandBar(showBack: false),
        body: CatalogBuilder(builder: (context, catalog) {
          final pins = catalog.locations
              .where((l) => l.hasCoordinates && catalog.couponsOfStore(l.storeId).isNotEmpty)
              .toList();
          final me = catalog.position;
          final center = catalog.area != null
              ? LatLng(catalog.area!.lat, catalog.area!.lng)
              : me != null
                  ? LatLng(me.lat, me.lng)
                  : pins.isNotEmpty
                      ? LatLng(pins.first.lat, pins.first.lng)
                      : const LatLng(33.72, -116.29);
          return FlutterMap(
            // Recentre when the chosen area changes.
            key: ValueKey(catalog.area?.id),
            options: MapOptions(initialCenter: center, initialZoom: 11),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.mrhotdeals.app',
              ),
              MarkerLayer(markers: [
                if (me != null)
                  Marker(point: LatLng(me.lat, me.lng), child: const Icon(Icons.my_location, color: Colors.blue)),
                for (final l in pins)
                  Marker(
                    point: LatLng(l.lat, l.lng),
                    width: 44,
                    height: 44,
                    alignment: Alignment.topCenter,
                    child: GestureDetector(
                      onTap: () => _preview(context, catalog, l),
                      child: const Icon(Icons.location_on, color: AppColors.red, size: 44),
                    ),
                  ),
              ]),
              const RichAttributionWidget(attributions: [TextSourceAttribution('OpenStreetMap contributors')]),
            ],
          );
        }),
      );
}
