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
  });

  final String id;
  final String storeId;
  final String? label;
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
