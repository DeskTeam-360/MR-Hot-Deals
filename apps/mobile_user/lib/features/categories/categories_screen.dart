import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme.dart';
import '../../data/repository.dart';
import '../../widgets/brand_header.dart';

class CategoriesScreen extends ConsumerWidget {
  const CategoriesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cats = ref.watch(dealsRepositoryProvider).categories();
    return Scaffold(
      appBar: const BrandBar(showBack: false),
      body: GridView.count(
        padding: const EdgeInsets.all(16),
        crossAxisCount: 2,
        mainAxisSpacing: 12,
        crossAxisSpacing: 12,
        childAspectRatio: 1.4,
        children: [
          for (final c in cats)
            Card(
              color: AppColors.redSoft,
              elevation: 0,
              child: Center(
                child: Text(c.name,
                    style: const TextStyle(
                        fontWeight: FontWeight.w700, color: AppColors.red)),
              ),
            ),
        ],
      ),
    );
  }
}
