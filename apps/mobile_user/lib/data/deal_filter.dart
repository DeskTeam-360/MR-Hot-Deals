import 'package:shared_models/shared_models.dart';

import 'catalog.dart';

enum DealSort {
  nearest('Nearest', 'Closest first · uses your location or home area'),
  newest('Newest', 'Recently added deals first'),
  popular('Most Popular', 'Most claimed so far'),
  expiring('Expiring Soon', 'Ending soonest first');

  const DealSort(this.label, this.hint);
  final String label;
  final String hint;
}

/// What the buyer picked in the Filters / Sort sheets.
class DealFilter {
  const DealFilter({this.areaId, this.categoryIds = const {}, this.sort = DealSort.nearest});

  /// null = the home area already chosen in the header.
  final String? areaId;
  final Set<String> categoryIds;
  final DealSort sort;

  DealFilter copyWith({String? areaId, bool clearArea = false, Set<String>? categoryIds, DealSort? sort}) => DealFilter(
        areaId: clearArea ? null : (areaId ?? this.areaId),
        categoryIds: categoryIds ?? this.categoryIds,
        sort: sort ?? this.sort,
      );
}

bool _inCategory(Catalog catalog, Coupon c, String id) =>
    c.categoryIds.contains(id) || (catalog.store(c.storeId)?.categoryIds.contains(id) ?? false);

/// Live deals matching [f], ordered by its sort.
List<Coupon> applyFilter(Catalog catalog, DealFilter f, List<Area> areas) {
  final area = areas.where((a) => a.id == f.areaId).firstOrNull;
  var list = area == null
      ? catalog.nearby()
      : catalog.allCoupons
          .where((c) => catalog.locationsFor(c).any(
              (l) => l.hasCoordinates && haversineKm(area.lat, area.lng, l.lat, l.lng) <= area.radiusKm))
          .toList();
  if (f.categoryIds.isNotEmpty) {
    list = list.where((c) => f.categoryIds.any((id) => _inCategory(catalog, c, id))).toList();
  }
  final inf = double.infinity;
  int by<T extends Comparable<T>>(T? a, T? b, {bool desc = false}) {
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    return desc ? b.compareTo(a) : a.compareTo(b);
  }

  switch (f.sort) {
    case DealSort.nearest:
      list.sort((a, b) => (catalog.distanceTo(a.storeId) ?? inf).compareTo(catalog.distanceTo(b.storeId) ?? inf));
    case DealSort.newest:
      list.sort((a, b) => by(a.createdAt, b.createdAt, desc: true));
    case DealSort.popular:
      list.sort((a, b) => b.usedCount.compareTo(a.usedCount));
    case DealSort.expiring:
      list.sort((a, b) => by(a.endAt, b.endAt));
  }
  return list;
}
