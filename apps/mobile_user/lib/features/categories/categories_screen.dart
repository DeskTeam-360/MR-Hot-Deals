import 'package:flutter/material.dart';

import '../../widgets/brand_header.dart';
import '../../widgets/category_card.dart';
import '../../widgets/deal_cards.dart';

class CategoriesScreen extends StatelessWidget {
  const CategoriesScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const BrandBar(showBack: false),
        body: CatalogBuilder(builder: (context, catalog) {
          if (catalog.categories.isEmpty) return const EmptyState('No categories yet.', icon: Icons.grid_view);
          return ListView(padding: const EdgeInsets.symmetric(vertical: 16), children: [
            CategoryGrid(categories: catalog.categories, countFor: (c) => catalog.couponsInCategory(c.id).length),
          ]);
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
