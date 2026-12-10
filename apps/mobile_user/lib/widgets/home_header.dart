import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/theme.dart';
import '../data/catalog.dart';
import '../data/deal_filter.dart';
import '../data/providers.dart';
import 'brand_header.dart';
import 'sheets.dart';

/// Red hero header: wordmark, bell, area picker, search + Filters.
class HomeHeader extends ConsumerWidget {
  const HomeHeader({super.key, this.title, this.onFilters});

  /// Shown instead of the big wordmark when set (inner tabs).
  final String? title;

  /// Overrides the Filters button (default: pick filters, then show the results).
  final VoidCallback? onFilters;

  Future<void> _defaultFilters(BuildContext context, WidgetRef ref) async {
    final picked = await showFilterSheet(context, ref, const DealFilter());
    if (picked != null && context.mounted) context.push('/deals', extra: picked);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final areaId = ref.watch(selectedAreaProvider);
    final area = (ref.watch(areasProvider).value ?? const <Area>[]).where((a) => a.id == areaId).firstOrNull;
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(16, MediaQuery.paddingOf(context).top + 10, 16, 18),
      decoration: const BoxDecoration(
        gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [AppColors.redDark, AppColors.red]),
        image: DecorationImage(image: AssetImage('assets/brand/header_bg.png'), fit: BoxFit.cover, alignment: Alignment.bottomCenter),
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(24)),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Wordmark(size: title == null ? 32 : 24)),
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => context.push('/notifications'),
            icon: const Icon(Icons.notifications_none, color: Colors.white),
            style: IconButton.styleFrom(backgroundColor: Colors.white24),
          ),
        ]),
        InkWell(
          onTap: () => showAreaSheet(context, ref),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              const Icon(Icons.place, color: Colors.white, size: 16),
              const SizedBox(width: 4),
              Text(area?.name ?? 'All areas', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
              const Icon(Icons.keyboard_arrow_down, color: Colors.white, size: 20),
            ]),
          ),
        ),
        Row(children: [
          Expanded(
            child: GestureDetector(
              onTap: () => context.push('/search'),
              child: Container(
                height: 46,
                padding: const EdgeInsets.symmetric(horizontal: 14),
                decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24)),
                child: const Row(children: [
                  Icon(Icons.search, color: AppColors.red),
                  SizedBox(width: 8),
                  Expanded(child: Text('Search pizza, nail salon…', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: AppColors.muted))),
                ]),
              ),
            ),
          ),
          const SizedBox(width: 8),
          SizedBox(
            height: 46,
            child: FilledButton.icon(
              onPressed: onFilters ?? () => _defaultFilters(context, ref),
              icon: const Icon(Icons.tune, size: 18),
              label: const Text('Filters'),
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.redDark,
                minimumSize: const Size(0, 46),
                padding: const EdgeInsets.symmetric(horizontal: 14),
              ),
            ),
          ),
        ]),
      ]),
    );
  }
}
