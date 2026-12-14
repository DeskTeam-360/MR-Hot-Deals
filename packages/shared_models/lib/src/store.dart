import 'converters.dart';

enum StoreStatus { pending, approved, suspended }

class Store {
  const Store({
    required this.id,
    required this.name,
    required this.ownerUid,
    this.logoUrl,
    this.coverImages = const [],
    this.categoryIds = const [],
    this.tags = const [],
    this.phone,
    this.website,
    this.menuUrl,
    this.instagram,
    this.commissionRate = 0.15,
    this.status = StoreStatus.pending,
    this.pageSections = const [],
    this.premium = false,
    this.plansAllowed = false,
    this.plans = const [],
    this.mapIcon,
    this.mapLabel,
    this.links = const [],
  });

  final String id;
  final String name;
  final String ownerUid;
  final String? logoUrl;
  final List<String> coverImages;
  final List<String> categoryIds;

  /// e.g. ["Sushi", "Happy Hour"]
  final List<String> tags;
  final String? phone;
  final String? website;
  final String? menuUrl;
  final String? instagram;

  /// Platform commission (0..1) taken from each paid redemption.
  final double commissionRate;
  final StoreStatus status;

  /// Sections the merchant arranged for the store page (about, featured deals,
  /// gallery, banner; plus the fixed `locations` and `deals`). Empty = default page.
  final List<Map<String, dynamic>> pageSections;

  /// Set by an admin only: shows the Premium badge on the store.
  final bool premium;

  /// Set by an admin only: this store may sell its own memberships.
  final bool plansAllowed;

  /// The store's plans (max 3): {id, name, cents, interval, perks}.
  final List<Map<String, dynamic>> plans;

  /// Set by an admin only: key of the special map marker icon (null = default pin).
  final String? mapIcon;

  /// Set by an admin only: 1-2 letters shown in the map pin when mapIcon is 'letter'.
  final String? mapLabel;

  /// Buttons under the store name, chosen by the merchant: {icon, label?, value}.
  /// Empty = fall back to phone / website / menuUrl / instagram.
  final List<Map<String, dynamic>> links;

  factory Store.fromMap(String id, Map<String, dynamic> m) => Store(
        id: id,
        name: m['name'] as String? ?? '',
        ownerUid: m['ownerUid'] as String? ?? '',
        logoUrl: m['logoUrl'] as String?,
        coverImages: readStrings(m['coverImages']),
        categoryIds: readStrings(m['categoryIds']),
        tags: readStrings(m['tags']),
        phone: m['phone'] as String?,
        website: m['website'] as String?,
        menuUrl: m['menuUrl'] as String?,
        instagram: m['instagram'] as String?,
        commissionRate: readDouble(m['commissionRate'], 0.15),
        status: readEnum(StoreStatus.values, m['status'], StoreStatus.pending),
        pageSections: m['pageSections'] is List
            ? [for (final s in m['pageSections'] as List) if (s is Map) Map<String, dynamic>.from(s)]
            : const [],
        links: m['links'] is List
            ? [for (final s in m['links'] as List) if (s is Map) Map<String, dynamic>.from(s)]
            : const [],
        mapLabel: (m['mapLabel'] as String?)?.trim().isEmpty ?? true ? null : (m['mapLabel'] as String).trim(),
        premium: m['premium'] as bool? ?? false,
        plansAllowed: m['plansAllowed'] as bool? ?? false,
        plans: m['plans'] is List
            ? [for (final s in m['plans'] as List) if (s is Map) Map<String, dynamic>.from(s)]
            : const [],
        mapIcon: (m['mapIcon'] as String?)?.isEmpty ?? true ? null : m['mapIcon'] as String?,
      );

  Map<String, dynamic> toMap() => {
        'name': name,
        'ownerUid': ownerUid,
        'logoUrl': logoUrl,
        'coverImages': coverImages,
        'categoryIds': categoryIds,
        'tags': tags,
        'phone': phone,
        'website': website,
        'menuUrl': menuUrl,
        'instagram': instagram,
        'commissionRate': commissionRate,
        'status': status.name,
        'pageSections': pageSections,
        'links': links,
        'premium': premium,
        'mapIcon': mapIcon,
        'mapLabel': mapLabel,
      };
}

/// stores/{storeId}/locations/{locationId}
class StoreLocation {
  const StoreLocation({
    required this.id,
    required this.storeId,
    required this.address,
    required this.city,
    required this.state,
    required this.zip,
    required this.lat,
    required this.lng,
    required this.geohash,
    this.label,
    this.openingHours = const {},
  });

  final String id;
  final String storeId;
  final String? label;

  /// {"mon": {"open": "10:00", "close": "21:00"} | null, ... "sun"}
  final Map<String, dynamic> openingHours;
  final String address;
  final String city;
  final String state;
  final String zip;
  final double lat;
  final double lng;

  /// Precision-9 geohash for radius queries (geoflutterfire_plus format:
  /// stored under `geo.geohash` together with `geo.geopoint`).
  final String geohash;

  String get fullAddress => '$address, $city, $state $zip';

  bool get hasCoordinates => !(lat == 0 && lng == 0);

  /// Open at [now] (the store's wall-clock time)? null when hours are unknown.
  bool? isOpenAt(DateTime now) {
    const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    if (!days.any((d) => openingHours[d] != null)) return null;
    final i = now.weekday - 1;
    final time = '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';
    final today = openingHours[days[i]] as Map?;
    final yesterday = openingHours[days[(i + 6) % 7]] as Map?;
    // Yesterday's shift that runs past midnight.
    if (yesterday != null &&
        (yesterday['close'] as String).compareTo(yesterday['open'] as String) <= 0 &&
        time.compareTo(yesterday['close'] as String) < 0) {
      return true;
    }
    if (today == null) return false;
    final open = today['open'] as String, close = today['close'] as String;
    if (close.compareTo(open) <= 0) return time.compareTo(open) >= 0;
    return time.compareTo(open) >= 0 && time.compareTo(close) < 0;
  }

  factory StoreLocation.fromMap(
          String id, String storeId, Map<String, dynamic> m) =>
      StoreLocation(
        id: id,
        storeId: storeId,
        label: m['label'] as String?,
        address: m['address'] as String? ?? '',
        city: m['city'] as String? ?? '',
        state: m['state'] as String? ?? '',
        zip: m['zip'] as String? ?? '',
        lat: readDouble(m['lat']),
        lng: readDouble(m['lng']),
        geohash: (m['geo'] as Map?)?['geohash'] as String? ?? '',
        openingHours: (m['openingHours'] as Map?)?.cast<String, dynamic>() ?? const {},
      );

  Map<String, dynamic> toMap() => {
        'storeId': storeId,
        'label': label,
        'address': address,
        'city': city,
        'state': state,
        'zip': zip,
        'lat': lat,
        'lng': lng,
        // `geo.geopoint` is written by the app/admin with the platform GeoPoint.
        'geo': {'geohash': geohash},
      };
}
