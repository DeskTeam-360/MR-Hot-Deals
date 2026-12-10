import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/theme.dart';
import '../data/catalog.dart';
import '../data/deal_filter.dart';
import '../data/providers.dart';
import '../data/search_scope.dart';
import 'brand_header.dart';
import 'sheets.dart';

const _headerDecoration = BoxDecoration(
  gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [AppColors.redDark, AppColors.red]),
  image: DecorationImage(image: AssetImage('assets/brand/header_bg.png'), fit: BoxFit.cover, alignment: Alignment.bottomCenter),
  borderRadius: BorderRadius.vertical(bottom: Radius.circular(24)),
);

Future<void> _defaultFilters(BuildContext context, WidgetRef ref) async {
  final picked = await showFilterSheet(context, ref, const DealFilter());
  if (picked != null && context.mounted) context.push('/deals', extra: picked);
}

/// Wordmark + notifications bell.
class _TopRow extends StatelessWidget {
  const _TopRow({this.title});
  final String? title;

  @override
  Widget build(BuildContext context) => Row(children: [
        Expanded(child: const Wordmark(size: 32)),
        IconButton(
          tooltip: 'Notifications',
          onPressed: () => context.push('/notifications'),
          icon: const Icon(Icons.notifications_none, color: Colors.white),
          style: IconButton.styleFrom(backgroundColor: Colors.white24),
        ),
      ]);
}

/// Current area, tap to change.
class _AreaRow extends ConsumerWidget {
  const _AreaRow();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final areaId = ref.watch(selectedAreaProvider);
    final area = (ref.watch(areasProvider).value ?? const <Area>[]).where((a) => a.id == areaId).firstOrNull;
    return Align(
      alignment: Alignment.centerLeft,
      child: InkWell(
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
    );
  }
}

/// Search pill + Filters button.
class _SearchRow extends ConsumerWidget {
  const _SearchRow({this.onFilters, this.scope = const SearchScope(), this.controller, this.onChanged});
  final VoidCallback? onFilters;
  final SearchScope scope;

  /// When set, the pill is a real text field that reports every change (used by the map).
  final TextEditingController? controller;
  final ValueChanged<String>? onChanged;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Row(children: [
        if (controller != null)
          Expanded(
            child: Container(
              height: 46,
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24)),
              child: TextField(
                controller: controller,
                onChanged: onChanged,
                textInputAction: TextInputAction.search,
                decoration: InputDecoration(
                  hintText: scope.hint,
                  hintStyle: const TextStyle(color: AppColors.muted),
                  border: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 13),
                  prefixIcon: const Icon(Icons.search, color: AppColors.red),
                  suffixIcon: controller!.text.isEmpty
                      ? null
                      : IconButton(
                          icon: const Icon(Icons.close, size: 18),
                          onPressed: () {
                            controller!.clear();
                            onChanged?.call('');
                          },
                        ),
                ),
              ),
            ),
          )
        else
        Expanded(
          child: GestureDetector(
            onTap: () => context.push('/search', extra: scope),
            child: Container(
              height: 46,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24)),
              child: Row(children: [
                const Icon(Icons.search, color: AppColors.red),
                const SizedBox(width: 8),
                Expanded(child: Text(scope.hint, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: AppColors.muted))),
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
            style: FilledButton.styleFrom(backgroundColor: AppColors.redDark, minimumSize: const Size(0, 46), padding: const EdgeInsets.symmetric(horizontal: 14)),
          ),
        ),
      ]);
}

/// Red hero header: wordmark, bell, area picker, search + Filters (not scrolling).
class HomeHeader extends StatelessWidget {
  const HomeHeader({super.key, this.title, this.onFilters, this.searchScope = const SearchScope(), this.searchController, this.onSearchChanged, this.compact = false});

  /// Only the area, search and Filters rows (no wordmark or bell), like a scrolled header.
  final bool compact;
  final SearchScope searchScope;
  final TextEditingController? searchController;
  final ValueChanged<String>? onSearchChanged;

  /// Shown instead of the big wordmark when set (inner tabs).
  final String? title;

  /// Overrides the Filters button (default: pick filters, then show the results).
  final VoidCallback? onFilters;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: EdgeInsets.fromLTRB(16, MediaQuery.paddingOf(context).top + 10, 16, 18),
        decoration: _headerDecoration,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (!compact) _TopRow(title: title),
          const _AreaRow(),
          _SearchRow(onFilters: onFilters, scope: searchScope, controller: searchController, onChanged: onSearchChanged),
        ]),
      );
}

/// The same header for scrolling screens: the wordmark and area row scroll away
/// and only the search + Filters row stays pinned. Use inside a NestedScrollView.
class HomeHeaderSliver extends StatelessWidget {
  const HomeHeaderSliver({super.key, this.title, this.onFilters, this.searchScope = const SearchScope()});
  final String? title;
  final VoidCallback? onFilters;
  final SearchScope searchScope;

  @override
  Widget build(BuildContext context) => SliverPersistentHeader(
        pinned: true,
        delegate: _HeaderDelegate(topPad: MediaQuery.paddingOf(context).top, title: title, onFilters: onFilters, scope: searchScope),
      );
}

class _HeaderDelegate extends SliverPersistentHeaderDelegate {
  _HeaderDelegate({required this.topPad, this.title, this.onFilters, required this.scope});
  final double topPad;
  final String? title;
  final VoidCallback? onFilters;
  final SearchScope scope;

  static const _search = 46.0;

  @override
  double get maxExtent => topPad + 10 + 54 + 36 + _search + 18;

  @override
  double get minExtent => topPad + 10 + _search + 14;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    final span = maxExtent - minExtent;
    final t = span <= 0 ? 1.0 : (shrinkOffset / span).clamp(0.0, 1.0);
    return Container(
      decoration: _headerDecoration,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Stack(children: [
        Positioned(
          top: topPad + 10, left: 0, right: 0,
          child: Opacity(
            opacity: 1 - t,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [_TopRow(title: title), const _AreaRow()]),
          ),
        ),
        Positioned(left: 0, right: 0, bottom: 18 - 4 * t, child: _SearchRow(onFilters: onFilters, scope: scope)),
      ]),
    );
  }

  @override
  bool shouldRebuild(_HeaderDelegate old) => old.topPad != topPad || old.title != title || old.onFilters != onFilters || old.scope != scope;
}
