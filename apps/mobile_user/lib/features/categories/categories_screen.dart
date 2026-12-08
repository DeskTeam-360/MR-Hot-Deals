import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';

class CategoriesScreen extends StatelessWidget {
  const CategoriesScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const BrandBar(showBack: false),
        body: CatalogBuilder(builder: (context, catalog) {
          if (catalog.categories.isEmpty) return const EmptyState('No categories yet.', icon: Icons.grid_view);
          return GridView.extent(
            padding: const EdgeInsets.all(16),
            maxCrossAxisExtent: 220,
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 1.4,
            children: [
              for (final c in catalog.categories)
                Card(
                  color: AppColors.redSoft,
                  elevation: 0,
                  child: InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: () => context.push('/category/${c.id}'),
                    child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                      Text(c.name, textAlign: TextAlign.center,
                          style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.red)),
                      Text('${catalog.couponsInCategory(c.id).length} deals',
                          style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                    ]),
                  ),
                ),
            ],
          );
        }),
      );
}

class CategoryDealsScreen extends StatelessWidget {
  const CategoryDealsScreen({super.key, required this.categoryId});
  final String categoryId;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const BrandBar(),
        body: CatalogBuilder(builder: (context, catalog) {
          final deals = catalog.couponsInCategory(categoryId);
          final name = catalog.categories.where((c) => c.id == categoryId).firstOrNull?.name ?? 'Deals';
          if (deals.isEmpty) return EmptyState('No $name deals in this area yet.');
          return ListView(
            padding: const EdgeInsets.all(12),
            children: [
              Padding(
                padding: const EdgeInsets.all(4),
                child: Text(name, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
              ),
              for (final c in deals) DealRow(catalog: catalog, coupon: c),
            ],
          );
        }),
      );
}
