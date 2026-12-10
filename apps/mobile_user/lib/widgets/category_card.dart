import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../core/theme.dart';
import '../data/providers.dart';
import 'brand_header.dart';

/// Photo card with the category name and deal count over a dark gradient.
class CategoryCard extends StatelessWidget {
  const CategoryCard({super.key, required this.category, required this.deals});
  final Category category;
  final int deals;

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: () => context.push('/category/${category.id}'),
          child: Stack(fit: StackFit.expand, children: [
            category.imageUrl == null || category.imageUrl!.isEmpty
                ? Container(
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [AppColors.red, AppColors.redDark]),
                    ),
                  )
                : ImageBox(url: category.imageUrl),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Colors.transparent, Color(0xB3000000)]),
              ),
            ),
            Positioned(
              left: 12, right: 12, bottom: 10,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                Text(category.name, maxLines: 2, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 15)),
                Text('$deals ${deals == 1 ? 'deal' : 'deals'}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
              ]),
            ),
          ]),
        ),
      );
}

/// Categories as a two-column grid or one wide card per row, as set in the admin
/// (non-scrolling, for use inside lists).
class CategoryGrid extends ConsumerWidget {
  const CategoryGrid({super.key, required this.categories, required this.countFor});
  final List<Category> categories;
  final int Function(Category) countFor;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final column = ref.watch(categoriesLayoutProvider).value == 'column';
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: 16),
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: column ? 1 : 2, mainAxisSpacing: 12, crossAxisSpacing: 12, childAspectRatio: column ? 2.6 : 1.35),
      itemCount: categories.length,
      itemBuilder: (_, i) => CategoryCard(category: categories[i], deals: countFor(categories[i])),
    );
  }
}
