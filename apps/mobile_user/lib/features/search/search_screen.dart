import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/catalog.dart';
import '../../data/deal_filter.dart';
import '../../data/providers.dart';
import '../../data/recent_searches.dart';
import '../../data/search_scope.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';
import '../../widgets/sheets.dart';

const _popular = ['Pizza', 'Happy Hour', 'Nail Salon', 'Golf', 'Tacos', 'Massage', 'Car Wash', 'BOGO'];

class SearchScreen extends ConsumerStatefulWidget {
  const SearchScreen({super.key, this.scope = const SearchScope()});

  /// The page the search was opened from decides what is searched.
  final SearchScope scope;

  @override
  ConsumerState<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends ConsumerState<SearchScreen> {
  final _ctrl = TextEditingController();
  final _focus = FocusNode();
  bool _submitted = false;
  DealFilter _filter = const DealFilter();

  String get _q => _ctrl.text.trim();
  int get _filterCount => (_filter.areaId != null ? 1 : 0) + _filter.categoryIds.length;

  @override
  void dispose() {
    _ctrl.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _run(String q) {
    final text = q.trim();
    _ctrl.value = TextEditingValue(text: text, selection: TextSelection.collapsed(offset: text.length));
    setState(() => _submitted = text.isNotEmpty);
    if (text.isNotEmpty) {
      ref.read(recentSearchesProvider.notifier).add(text);
      _focus.unfocus();
    }
  }

  Future<void> _openFilters() async {
    final picked = await showFilterSheet(context, ref, _filter);
    if (picked != null) setState(() => _filter = picked);
  }

  void _back() => context.canPop() ? context.pop() : context.go('/home');

  @override
  Widget build(BuildContext context) {
    final areaId = ref.watch(selectedAreaProvider);
    final area = (ref.watch(areasProvider).value ?? const <Area>[]).where((a) => a.id == areaId).firstOrNull;
    return Scaffold(
      body: Column(children: [
        _header(area),
        Expanded(
          child: CatalogBuilder(builder: (context, catalog) {
            final areas = ref.watch(areasProvider).value ?? const <Area>[];
            if (_q.isEmpty) return _idle(catalog);
            final allowed = widget.scope.pool?.call(catalog).map((c) => c.id).toSet();
            final matches = applyFilter(catalog, _filter, areas).where((c) => (allowed?.contains(c.id) ?? true) && catalog.matches(c, _q)).toList();
            if (widget.scope.nearestFirst) {
              matches.sort((a, b) => (catalog.distanceTo(a.storeId) ?? double.infinity).compareTo(catalog.distanceTo(b.storeId) ?? double.infinity));
            }
            return _submitted ? _results(catalog, matches, areas) : _suggestions(catalog, matches);
          }),
        ),
      ]),
    );
  }

  Widget _header(Area? area) => Container(
        width: double.infinity,
        padding: EdgeInsets.fromLTRB(12, MediaQuery.paddingOf(context).top + 10, 16, 16),
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [AppColors.redDark, AppColors.red]),
          image: DecorationImage(image: AssetImage('assets/brand/header_bg.png'), fit: BoxFit.cover, alignment: Alignment.bottomCenter),
          borderRadius: BorderRadius.vertical(bottom: Radius.circular(24)),
        ),
        child: Column(children: [
          Row(children: [
            IconButton(
              onPressed: _back,
              icon: const Icon(Icons.arrow_back, color: Colors.white),
              style: IconButton.styleFrom(backgroundColor: Colors.white24),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Container(
                height: 46,
                decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24)),
                child: TextField(
                  controller: _ctrl,
                  focusNode: _focus,
                  autofocus: true,
                  textInputAction: TextInputAction.search,
                  onChanged: (_) => setState(() => _submitted = false),
                  onSubmitted: _run,
                  decoration: InputDecoration(
                    hintText: widget.scope.hint,
                    border: InputBorder.none,
                    contentPadding: const EdgeInsets.symmetric(vertical: 13),
                    prefixIcon: const Icon(Icons.search, color: AppColors.red),
                    suffixIcon: _ctrl.text.isEmpty
                        ? null
                        : IconButton(
                            onPressed: () {
                              _ctrl.clear();
                              setState(() => _submitted = false);
                              _focus.requestFocus();
                            },
                            icon: const Icon(Icons.close, size: 18),
                          ),
                  ),
                ),
              ),
            ),
          ]),
          const SizedBox(height: 10),
          Row(children: [
            InkWell(
              borderRadius: BorderRadius.circular(20),
              onTap: () => showAreaSheet(context, ref),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(color: Colors.white24, borderRadius: BorderRadius.circular(20)),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.place, color: Colors.white, size: 16),
                  const SizedBox(width: 4),
                  Text(area?.name ?? 'All areas', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                ]),
              ),
            ),
            const Spacer(),
            FilledButton.icon(
              onPressed: _openFilters,
              icon: const Icon(Icons.tune, size: 18),
              label: Text(_filterCount == 0 ? 'Filters' : 'Filters · $_filterCount'),
              style: FilledButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: AppColors.red,
                minimumSize: const Size(0, 40),
                padding: const EdgeInsets.symmetric(horizontal: 14),
              ),
            ),
          ]),
        ]),
      );

  Widget _label(String t) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 18, 4, 8),
        child: Text(t, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.muted, letterSpacing: 0.6)),
      );

  Widget _pill(String label, {required VoidCallback onTap, bool soft = false}) => InkWell(
        borderRadius: BorderRadius.circular(30),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          decoration: BoxDecoration(
            color: soft ? AppColors.redSoft : Colors.white,
            borderRadius: BorderRadius.circular(30),
            border: Border.all(color: soft ? Colors.transparent : Colors.black12),
          ),
          child: Text(label, style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13, color: soft ? AppColors.red : AppColors.ink)),
        ),
      );

  /// Nothing typed yet: popular searches, recent searches, categories.
  Widget _idle(Catalog catalog) {
    final recent = ref.watch(recentSearchesProvider);
    return ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
      _label('POPULAR SEARCHES'),
      Wrap(spacing: 8, runSpacing: 8, children: [for (final p in _popular) _pill(p, onTap: () => _run(p))]),
      if (recent.isNotEmpty) ...[
        Row(children: [
          Expanded(child: _label('RECENT')),
          TextButton(
            onPressed: () => ref.read(recentSearchesProvider.notifier).clear(),
            child: const Text('Clear', style: TextStyle(color: AppColors.red)),
          ),
        ]),
        for (final r in recent)
          ListTile(
            contentPadding: EdgeInsets.zero,
            dense: true,
            leading: const Icon(Icons.history, color: AppColors.muted),
            title: Text(r),
            trailing: const Icon(Icons.north_west, size: 16, color: AppColors.muted),
            onTap: () => _run(r),
          ),
      ],
      if (catalog.categories.isNotEmpty) ...[
        _label('BROWSE A CATEGORY'),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final c in catalog.categories) _pill(c.name, soft: true, onTap: () => context.push('/category/${c.id}')),
        ]),
      ],
    ]);
  }

  /// Typing: quick matches under a "See all results" row.
  Widget _suggestions(Catalog catalog, List<Coupon> matches) {
    final q = _q.toLowerCase();
    return ListView(padding: const EdgeInsets.all(16), children: [
      Card(
        child: Column(children: [
          ListTile(
            leading: const Icon(Icons.search, color: AppColors.red),
            title: Text('See all results for “$_q”', style: const TextStyle(fontWeight: FontWeight.w700)),
            onTap: () => _run(_q),
          ),
          for (final c in matches.take(6)) ...[
            const Divider(height: 1, indent: 16, endIndent: 16),
            Builder(builder: (context) {
              final store = catalog.store(c.storeId);
              final byName = (store?.name ?? '').toLowerCase().contains(q);
              final tag = store?.tags.where((t) => t.toLowerCase().contains(q)).firstOrNull;
              return ListTile(
                title: Text(store?.name ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
                subtitle: Text(c.title, maxLines: 1, overflow: TextOverflow.ellipsis),
                trailing: byName
                    ? const Pill('Business', color: Color(0xFF8A5A00), background: Color(0xFFFFF1D6))
                    : tag != null
                        ? Pill('Tagged: $_q', color: Color(0xFF8A5A00), background: Color(0xFFFFF1D6))
                        : null,
                onTap: () {
                  ref.read(recentSearchesProvider.notifier).add(_q);
                  context.push('/deal/${c.id}');
                },
              );
            }),
          ],
        ]),
      ),
    ]);
  }

  Widget _results(Catalog catalog, List<Coupon> matches, List<Area> areas) {
    final saved = ref.watch(savedDealsProvider).value ?? const <String>[];
    final cats = {for (final c in catalog.categories) c.id: c.name};
    Widget removable(String label, VoidCallback onRemove) => Chip(
          label: Text(label, style: const TextStyle(color: AppColors.red, fontWeight: FontWeight.w600, fontSize: 13)),
          deleteIcon: const Icon(Icons.close, size: 16, color: AppColors.red),
          onDeleted: onRemove,
          backgroundColor: AppColors.redSoft,
          side: const BorderSide(color: AppColors.red),
          shape: const StadiumBorder(),
        );
    final filterChips = [
      if (_filter.areaId != null)
        removable(areas.where((a) => a.id == _filter.areaId).firstOrNull?.name ?? 'Area', () => setState(() => _filter = _filter.copyWith(clearArea: true))),
      for (final id in _filter.categoryIds)
        removable(cats[id] ?? 'Category', () => setState(() => _filter = _filter.copyWith(categoryIds: {..._filter.categoryIds}..remove(id)))),
    ];
    return ListView(padding: const EdgeInsets.fromLTRB(16, 16, 16, 24), children: [
      Row(children: [
        Expanded(
          child: Text(
            matches.isEmpty ? 'No results for “$_q”' : '${matches.length} ${matches.length == 1 ? 'deal' : 'deals'} for “$_q”',
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
          ),
        ),
        OutlinedButton.icon(
          onPressed: () async {
            final s = await showSortSheet(context, title: 'results', current: _filter.sort);
            if (s != null) setState(() => _filter = _filter.copyWith(sort: s));
          },
          icon: const Icon(Icons.swap_vert, size: 18),
          label: Text(_filter.sort.label),
          style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40), foregroundColor: AppColors.ink, side: const BorderSide(color: Colors.black26)),
        ),
      ]),
      if (filterChips.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(top: 10),
          child: Wrap(spacing: 8, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
            ...filterChips,
            TextButton(
              onPressed: () => setState(() => _filter = _filter.copyWith(clearArea: true, categoryIds: const {})),
              child: const Text('Clear all'),
            ),
          ]),
        ),
      const SizedBox(height: 8),
      if (matches.isEmpty)
        _noResults(areas)
      else
        for (final c in matches) _ResultCard(catalog: catalog, coupon: c, query: _q, saved: saved.contains(c.id)),
    ]);
  }

  Widget _noResults(List<Area> areas) => Card(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(children: [
            const CircleAvatar(radius: 32, backgroundColor: AppColors.redSoft, child: Icon(Icons.search_off, color: AppColors.red, size: 30)),
            const SizedBox(height: 14),
            const Text('No deals found', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            Text(
              _filterCount > 0
                  ? 'Nothing matches “$_q” with these filters. Try removing a filter or searching everywhere.'
                  : 'Nothing matches “$_q” here yet. Try another search.',
              textAlign: TextAlign.center,
              style: const TextStyle(color: AppColors.muted),
            ),
            const SizedBox(height: 16),
            if (_filterCount > 0) ...[
              FilledButton(
                onPressed: () => setState(() => _filter = _filter.copyWith(clearArea: true, categoryIds: const {})),
                child: const Text('Clear filters'),
              ),
              const SizedBox(height: 10),
            ],
            OutlinedButton(
              onPressed: () {
                _ctrl.clear();
                setState(() => _submitted = false);
                _focus.requestFocus();
              },
              child: const Text('Try another search'),
            ),
          ]),
        ),
      );
}

class _ResultCard extends StatelessWidget {
  const _ResultCard({required this.catalog, required this.coupon, required this.query, required this.saved});
  final Catalog catalog;
  final Coupon coupon;
  final String query;
  final bool saved;

  @override
  Widget build(BuildContext context) {
    final store = catalog.store(coupon.storeId);
    final q = query.toLowerCase();
    final locations = catalog.locationsFor(coupon);
    final where = [if (locations.isNotEmpty) locations.first.city, distanceLabel(catalog.distanceTo(coupon.storeId))].where((s) => s.isNotEmpty).join(' · ');
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push('/deal/${coupon.id}'),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            ClipRRect(borderRadius: BorderRadius.circular(12), child: ImageBox(url: coupon.images.firstOrNull ?? store?.logoUrl, width: 84, height: 84)),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(store?.name ?? '', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                Text(coupon.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                if (where.isNotEmpty) Text(where, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                const SizedBox(height: 6),
                Wrap(spacing: 6, runSpacing: 4, children: [
                  if ((store?.name ?? '').toLowerCase().contains(q)) const Pill('Business', color: Color(0xFF8A5A00), background: Color(0xFFFFF1D6)),
                  if (saved) const Pill('Saved'),
                  if (store?.tags.any((t) => t.toLowerCase().contains(q)) ?? false)
                    Pill('Tagged: $query', color: const Color(0xFF8A5A00), background: const Color(0xFFFFF1D6)),
                ]),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}
