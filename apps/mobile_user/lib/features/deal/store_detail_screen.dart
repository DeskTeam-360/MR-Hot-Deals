import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../data/repository.dart';
import '../../widgets/brand_header.dart';
import 'location_tile.dart';

class StoreDetailScreen extends ConsumerWidget {
  const StoreDetailScreen({super.key, required this.storeId});
  final String storeId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(dealsRepositoryProvider);
    final store = repo.store(storeId);
    final deals = repo.couponsOf(storeId);
    final locs = repo.locationsOf(storeId);

    return Scaffold(
      appBar: BrandBar(actions: [
        IconButton(onPressed: () {}, icon: const Icon(Icons.bookmark_border)),
      ]),
      body: ListView(
        children: [
          ImageBox(url: store.coverImages.firstOrNull, height: 180),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(store.name,
                    style: const TextStyle(
                        fontSize: 24, fontWeight: FontWeight.w800)),
                Text(store.tags.join(' • '),
                    style: const TextStyle(color: AppColors.muted)),
                const SizedBox(height: 12),
                Row(children: [
                  for (final (icon, label) in [
                    (Icons.call, 'Call'),
                    (Icons.public, 'Website'),
                    (Icons.description, 'Menu'),
                    (Icons.camera_alt_outlined, 'Instagram'),
                  ])
                    Expanded(
                      child: Card(
                        color: AppColors.redSoft,
                        elevation: 0,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          child: Column(children: [
                            Icon(icon, color: AppColors.red),
                            Text(label, style: const TextStyle(fontSize: 11)),
                          ]),
                        ),
                      ),
                    ),
                ]),
                const SizedBox(height: 8),
                if (locs.isNotEmpty) LocationTile(location: locs.first),
                const SizedBox(height: 16),
                Text('Available Hot Deals (${deals.length})',
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                for (final d in deals)
                  Card(
                    child: ListTile(
                      title: Text(d.title,
                          style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (d.subtitle != null) Text(d.subtitle!),
                          const SizedBox(height: 4),
                          Wrap(spacing: 4, children: [
                            for (final b in d.badges) Chip2(b),
                          ]),
                        ],
                      ),
                      trailing: const Icon(Icons.arrow_forward,
                          color: AppColors.red),
                      onTap: () => context.push('/deal/${d.id}'),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
