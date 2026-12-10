import 'package:flutter/material.dart';

import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';
import '../../widgets/home_header.dart';

/// Deals in the chosen area, nearest first.
class NearScreen extends StatelessWidget {
  const NearScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const HomeHeader(title: 'Near Me'),
          Expanded(
            child: CatalogBuilder(builder: (context, catalog) {
              final deals = catalog.nearby();
              if (deals.isEmpty) return const EmptyState('No deals in this area yet. Try another area.');
              return ListView(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                children: [
                  Text('${deals.length} ${deals.length == 1 ? 'deal' : 'deals'} near you', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 8),
                  for (final c in deals) DealRow(catalog: catalog, coupon: c),
                ],
              );
            }),
          ),
        ]),
      );
}
