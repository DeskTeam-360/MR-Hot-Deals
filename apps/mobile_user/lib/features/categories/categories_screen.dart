import 'package:flutter/material.dart';

import '../../widgets/brand_header.dart';
import '../../widgets/category_card.dart';

/// All categories (reached from "Browse Categories"); the Categories tab itself is the Home screen.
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
