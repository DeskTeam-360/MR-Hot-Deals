import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';

import '../../core/theme.dart';
import '../../data/repository.dart';
import '../../widgets/brand_header.dart';

/// Deals map on OpenStreetMap tiles.
/// NOTE: the public OSM tile server has a strict usage policy; switch to a
/// paid/self-hosted tile provider (MapTiler, Stadia, etc.) before launch.
class MapsScreen extends ConsumerWidget {
  const MapsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(dealsRepositoryProvider);
    final locations = repo.locations();
    return Scaffold(
      appBar: const BrandBar(showBack: false),
      body: FlutterMap(
        options: const MapOptions(
          initialCenter: LatLng(33.72, -116.29),
          initialZoom: 11,
        ),
        children: [
          TileLayer(
            urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            userAgentPackageName: 'com.mrhotdeals.mrhotdeals_user',
          ),
          MarkerLayer(
            markers: [
              for (final l in locations)
                Marker(
                  point: LatLng(l.lat, l.lng),
                  width: 44,
                  height: 44,
                  child: GestureDetector(
                    onTap: () => context.push('/store/${l.storeId}'),
                    child: const Icon(Icons.location_on,
                        color: AppColors.red, size: 44),
                  ),
                ),
            ],
          ),
          const RichAttributionWidget(
            attributions: [TextSourceAttribution('OpenStreetMap contributors')],
          ),
        ],
      ),
    );
  }
}
