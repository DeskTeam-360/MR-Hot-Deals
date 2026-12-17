import 'package:shared_models/shared_models.dart';

/// One section of the Home screen, configured in the web admin (appConfig/home).
/// One slide of a banner section: an image that may open a deal or a merchant.
class BannerSlide {
  const BannerSlide({required this.imageUrl, this.dealId, this.storeId});
  final String imageUrl;
  final String? dealId;
  final String? storeId;

  /// App route this slide opens, or null when it is not clickable.
  String? get route => dealId != null ? '/deal/$dealId' : storeId != null ? '/store/$storeId' : null;
}

class HomeSection {
  const HomeSection({
    required this.type,
    required this.title,
    this.subtitle,
    this.campaignId,
    this.couponIds = const [],
    this.imageUrl,
    this.slides = const [],
    this.layout,
    this.startAt,
    this.endAt,
  });

  final String type; // banner | categories | campaign | featured | nearby
  final String title;

  /// Optional line under the title, set in the admin.
  final String? subtitle;
  final String? campaignId;
  final List<String> couponIds;
  final String? imageUrl;

  /// Banner slides (swipeable). Older single-image banners become one slide.
  final List<BannerSlide> slides;

  /// Category shortcuts only: 'grid' | 'column' | 'chips'. null = the older global setting.
  final String? layout;

  /// Optional schedule: the section is shown only between these times.
  final DateTime? startAt;
  final DateTime? endAt;

  bool isLiveAt(DateTime now) => (startAt == null || !now.isBefore(startAt!)) && (endAt == null || now.isBefore(endAt!));

  static const defaults = [
    HomeSection(type: 'nearby', title: 'Explore Hot Deals'),
    HomeSection(type: 'categories', title: 'Browse Categories'),
  ];
}

class Area {
  const Area({required this.id, required this.name, required this.lat, required this.lng, required this.radiusKm});
  final String id;
  final String name;
  final double lat;
  final double lng;
  final double radiusKm;
}

typedef LatLngPoint = ({double lat, double lng});

/// Everything public the app shows, plus the lookups screens need.
class Catalog {
  Catalog({
    required List<Store> stores,
    required this.locations,
    required List<Coupon> coupons,
    required this.categories,
    required this.campaigns,
    this.area,
    this.position,
    DateTime? now,
  })  : _now = now ?? DateTime.now(),
        _stores = {for (final s in stores) s.id: s} {
    // Only live deals of approved stores.
    _coupons = {
      for (final c in coupons)
        if (_stores.containsKey(c.storeId) &&
            (c.startAt == null || !c.startAt!.isAfter(_now)) &&
            (c.endAt == null || c.endAt!.isAfter(_now)))
          c.id: c,
    };
  }

  final Map<String, Store> _stores;
  late final Map<String, Coupon> _coupons;
  final List<StoreLocation> locations;
  final List<Category> categories;
  final List<Campaign> campaigns;
  final Area? area;
  final LatLngPoint? position;
  final DateTime _now;

  Store? store(String id) => _stores[id];
  Coupon? coupon(String id) => _coupons[id];
  Iterable<Coupon> get allCoupons => _coupons.values;

  List<StoreLocation> locationsOf(String storeId) =>
      locations.where((l) => l.storeId == storeId).toList();

  List<StoreLocation> locationsFor(Coupon c) => locationsOf(c.storeId)
      .where((l) => c.locationIds.isEmpty || c.locationIds.contains(l.id))
      .toList();

  bool _inArea(StoreLocation l) =>
      area == null ||
      (l.hasCoordinates && haversineKm(area!.lat, area!.lng, l.lat, l.lng) <= area!.radiusKm);

  /// Km to the closest branch: from the area picked by hand, else from the user's location.
  double? distanceTo(String storeId) {
    final from = area != null ? (lat: area!.lat, lng: area!.lng) : position;
    if (from == null) return null;
    double? best;
    for (final l in locationsOf(storeId).where((l) => l.hasCoordinates)) {
      final d = haversineKm(from.lat, from.lng, l.lat, l.lng);
      if (best == null || d < best) best = d;
    }
    return best;
  }

  /// Live deals available in the selected area, closest first.
  List<Coupon> nearby() {
    final list = _coupons.values
        .where((c) => area == null || locationsFor(c).any(_inArea))
        .toList();
    list.sort((a, b) => (distanceTo(a.storeId) ?? double.infinity)
        .compareTo(distanceTo(b.storeId) ?? double.infinity));
    return list;
  }

  List<Coupon> couponsOfStore(String storeId) =>
      _coupons.values.where((c) => c.storeId == storeId).toList();

  /// Categories with at least one deal nearby; empty ones stay hidden.
  List<Category> get liveCategories => [for (final c in categories) if (couponsInCategory(c.id).isNotEmpty) c];

  List<Coupon> couponsInCategory(String categoryId) => nearby()
      .where((c) =>
          c.categoryIds.contains(categoryId) ||
          (_stores[c.storeId]?.categoryIds.contains(categoryId) ?? false))
      .toList();

  Campaign? campaign(String? id) {
    for (final c in campaigns) {
      if (c.id == id &&
          c.isActive &&
          (c.startAt == null || !c.startAt!.isAfter(_now)) &&
          (c.endAt == null || c.endAt!.isAfter(_now))) {
        return c;
      }
    }
    return null;
  }

  List<Coupon> byIds(List<String> ids) => ids.map(coupon).whereType<Coupon>().toList();

  /// Whether [c] (or its store) mentions [query] in title, subtitle, store name or tags.
  bool matches(Coupon c, String query) {
    final q = query.trim().toLowerCase();
    final s = _stores[c.storeId];
    if (q.isEmpty || s == null) return false;
    return '${c.title} ${c.subtitle ?? ''} ${s.name} ${s.tags.join(' ')}'.toLowerCase().contains(q);
  }

  List<Coupon> search(String query) => nearby().where((c) => matches(c, query)).toList();
}
