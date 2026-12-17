import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/theme.dart';
import '../data/catalog.dart';
import '../data/deal_filter.dart';
import '../data/providers.dart';
import '../data/push.dart';
import 'brand_header.dart' show Pill;

const _sheetShape = RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24)));

class _OptionTile extends StatelessWidget {
  const _OptionTile({required this.title, this.subtitle, this.icon, this.trailing, required this.selected, required this.onTap});
  final String title;
  final String? subtitle;
  final IconData? icon;
  final Widget? trailing;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Material(
          color: selected ? AppColors.redSoft : Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: BorderSide(color: selected ? AppColors.red : Colors.black12),
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(children: [
                if (icon != null) Padding(padding: const EdgeInsets.only(right: 12), child: Icon(icon, color: AppColors.red)),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
                    if (subtitle != null) Text(subtitle!, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                  ]),
                ),
                ?trailing,
              ]),
            ),
          ),
        ),
      );
}

/// "Choose your home area" sheet. Applies the choice itself.
Future<void> showAreaSheet(BuildContext context, WidgetRef ref) async {
  final areas = ref.read(areasProvider).value ?? const <Area>[];
  final comingSoon = ref.read(comingSoonAreasProvider).value ?? const <String>[];
  final current = ref.read(selectedAreaProvider);
  final picked = await showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    backgroundColor: AppColors.cream,
    shape: _sheetShape,
    builder: (ctx) => SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(ctx).height * 0.8),
        child: ListView(shrinkWrap: true, padding: const EdgeInsets.fromLTRB(16, 0, 16, 16), children: [
          const Text('Choose your home area', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
          const SizedBox(height: 2),
          const Text('We show deals here whenever location sharing is off.', style: TextStyle(color: AppColors.muted, fontSize: 13)),
          const SizedBox(height: 14),
          _OptionTile(
            icon: Icons.near_me_outlined,
            title: 'Use my current location',
            subtitle: 'Shows the closest deals first',
            selected: current == null,
            trailing: current == null ? const Text('Selected', style: TextStyle(color: AppColors.red, fontWeight: FontWeight.w700)) : null,
            onTap: () => Navigator.pop(ctx, ''),
          ),
          for (final a in areas)
            _OptionTile(
              title: a.name,
              subtitle: 'Live now',
              selected: current == a.id,
              trailing: current == a.id ? const Text('Selected', style: TextStyle(color: AppColors.red, fontWeight: FontWeight.w700)) : null,
              onTap: () => Navigator.pop(ctx, a.id),
            ),
          for (final name in comingSoon)
            Opacity(
              opacity: 0.55,
              child: _OptionTile(
                title: name,
                subtitle: 'Coming soon',
                selected: false,
                trailing: const Pill('SOON', color: AppColors.muted, background: Colors.black12),
                onTap: () {},
              ),
            ),
        ]),
      ),
    ),
  );
  if (picked == null) return;
  final id = picked.isEmpty ? null : picked;
  await ref.read(selectedAreaProvider.notifier).select(id);
  if (id == null) ref.invalidate(positionProvider);
  await Push.setArea(id);
}

/// "Sort ..." sheet; returns the chosen sort, or null when dismissed.
Future<DealSort?> showSortSheet(BuildContext context, {required String title, required DealSort current}) =>
    showModalBottomSheet<DealSort>(
      context: context,
      showDragHandle: true,
      backgroundColor: AppColors.cream,
      shape: _sheetShape,
      builder: (ctx) => SafeArea(
        child: ListView(shrinkWrap: true, padding: const EdgeInsets.fromLTRB(16, 0, 16, 16), children: [
          Row(children: [
            Expanded(child: Text('Sort $title', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800))),
            IconButton(onPressed: () => Navigator.pop(ctx), icon: const Icon(Icons.close), style: IconButton.styleFrom(backgroundColor: Colors.black12)),
          ]),
          const SizedBox(height: 8),
          for (final s in DealSort.values)
            _OptionTile(
              title: s.label,
              subtitle: s.hint,
              selected: s == current,
              trailing: Icon(s == current ? Icons.radio_button_checked : Icons.radio_button_unchecked, color: s == current ? AppColors.red : Colors.black26),
              onTap: () => Navigator.pop(ctx, s),
            ),
        ]),
      ),
    );

class _Chip extends StatelessWidget {
  const _Chip(this.label, {required this.selected, required this.onTap});
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
        borderRadius: BorderRadius.circular(30),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          decoration: BoxDecoration(
            color: selected ? AppColors.red : Colors.white,
            borderRadius: BorderRadius.circular(30),
            border: Border.all(color: selected ? AppColors.red : Colors.black12),
          ),
          child: Text(label, style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13, color: selected ? Colors.white : AppColors.ink)),
        ),
      );
}

/// "Filter deals" sheet; returns the new filter when applied, null when cancelled.
Future<DealFilter?> showFilterSheet(BuildContext context, WidgetRef ref, DealFilter initial) {
  final catalog = ref.read(catalogProvider).value;
  final areas = ref.read(areasProvider).value ?? const <Area>[];
  return showModalBottomSheet<DealFilter>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    backgroundColor: AppColors.cream,
    shape: _sheetShape,
    builder: (ctx) {
      var f = initial;
      return StatefulBuilder(builder: (ctx, setState) {
        final count = catalog == null ? null : applyFilter(catalog, f, areas).length;
        Widget label(String t) => Padding(
              padding: const EdgeInsets.only(top: 18, bottom: 8),
              child: Text(t, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.muted, letterSpacing: 0.6)),
            );
        return SafeArea(
          child: ConstrainedBox(
            constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(ctx).height * 0.9),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Flexible(
                child: ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 8), shrinkWrap: true, children: [
                  Row(children: [
                    const Expanded(child: Text('Filter deals', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800))),
                    TextButton(
                      onPressed: () => setState(() => f = const DealFilter()),
                      child: const Text('Reset', style: TextStyle(color: AppColors.red, fontWeight: FontWeight.w700)),
                    ),
                  ]),
                  label('CITY / AREA'),
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    _Chip('Nearby', selected: f.areaId == null, onTap: () => setState(() => f = f.copyWith(clearArea: true))),
                    for (final a in areas)
                      _Chip(a.name, selected: f.areaId == a.id, onTap: () => setState(() => f = f.copyWith(areaId: a.id))),
                  ]),
                  if (catalog != null && catalog.liveCategories.isNotEmpty) ...[
                    label('CATEGORY'),
                    Wrap(spacing: 8, runSpacing: 8, children: [
                      for (final c in catalog.liveCategories)
                        _Chip(c.name, selected: f.categoryIds.contains(c.id), onTap: () => setState(() {
                              final ids = {...f.categoryIds};
                              ids.contains(c.id) ? ids.remove(c.id) : ids.add(c.id);
                              f = f.copyWith(categoryIds: ids);
                            })),
                    ]),
                  ],
                  label('SORT BY'),
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final s in DealSort.values) _Chip(s.label, selected: f.sort == s, onTap: () => setState(() => f = f.copyWith(sort: s))),
                  ]),
                ]),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                child: Row(children: [
                  Expanded(child: OutlinedButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel'))),
                  const SizedBox(width: 12),
                  Expanded(
                    flex: 2,
                    child: FilledButton(
                      onPressed: () => Navigator.pop(ctx, f),
                      child: Text(count == null ? 'Show deals' : 'Show $count ${count == 1 ? 'deal' : 'deals'}'),
                    ),
                  ),
                ]),
              ),
            ]),
          ),
        );
      });
    },
  );
}
