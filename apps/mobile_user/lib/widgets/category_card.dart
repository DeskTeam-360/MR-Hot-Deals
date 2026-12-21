import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../core/theme.dart';
import '../data/providers.dart';
import 'brand_header.dart';

/// Photo card with the category name and deal count over a dark gradient.
class CategoryCard extends StatelessWidget {
  const CategoryCard({super.key, required this.category, required this.deals, this.grid = false});
  final Category category;
  final int deals;

  /// Grid cards use the 4:3 grid photo when the admin uploaded one.
  final bool grid;

  String? get _image {
    final g = category.gridImageUrl;
    return grid && g != null && g.isNotEmpty ? g : category.imageUrl;
  }

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: () => context.push('/category/${category.id}'),
          child: Stack(fit: StackFit.expand, children: [
            _image == null || _image!.isEmpty
                ? Container(
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [AppColors.red, AppColors.redDark]),
                    ),
                  )
                : ImageBox(url: _image),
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

/// Categories as a two-column grid, one wide card per row, or a row of chips, as set in
/// the admin for the Home section (non-scrolling, for use inside lists).
class CategoryGrid extends ConsumerWidget {
  const CategoryGrid({super.key, required this.categories, required this.countFor, this.layout});
  final List<Category> categories;

  /// 'grid' | 'column' | 'chips'; null follows the older global setting.
  final String? layout;
  final int Function(Category) countFor;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mode = layout ?? (ref.watch(categoriesLayoutProvider).value == 'column' ? 'column' : 'grid');
    if (mode == 'chips') {
      return SizedBox(
        height: 48,
        child: ListView.separated(
          padding: const EdgeInsets.fromLTRB(16, 2, 16, 4),
          scrollDirection: Axis.horizontal,
          itemCount: categories.length,
          separatorBuilder: (_, _) => const SizedBox(width: 8),
          itemBuilder: (_, i) {
            final color = _hex(categories[i].chipColor) ?? AppColors.red;
            return Material(
            color: Colors.white,
            elevation: 2,
            shadowColor: Colors.black38,
            borderRadius: BorderRadius.circular(14),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => context.push('/category/${categories[i].id}'),
              child: Ink(
                decoration: BoxDecoration(borderRadius: BorderRadius.circular(14), border: Border.all(color: color.withValues(alpha: 0.35))),
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Center(child: Text(categories[i].name, style: TextStyle(color: color, fontWeight: FontWeight.w700))),
              ),
            ),
          );
          },
        ),
      );
    }
    final column = mode == 'column';
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: 16),
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: column ? 1 : 2, mainAxisSpacing: 12, crossAxisSpacing: 12, childAspectRatio: column ? 2.6 : 1.35),
      itemCount: categories.length,
      itemBuilder: (_, i) => CategoryCard(category: categories[i], deals: countFor(categories[i]), grid: !column),
    );
  }
}

/// '#RRGGBB' -> Color, or null when empty or malformed.
Color? _hex(String? v) {
  if (v == null) return null;
  final h = v.replaceFirst('#', '');
  final n = h.length == 6 ? int.tryParse(h, radix: 16) : null;
  return n == null ? null : Color(0xFF000000 | n);
}
