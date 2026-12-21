import 'converters.dart';

class Category {
  const Category({
    required this.id,
    required this.name,
    this.icon,
    this.imageUrl,
    this.gridImageUrl,
    this.chipColor,
    this.order = 0,
    this.isActive = true,
    this.featuredCouponIds = const [],
  });

  final String id;
  final String name;
  final String? icon;
  /// Wide photo (3:1) for the Column layout; also the fallback for Grid.
  final String? imageUrl;

  /// Photo (4:3) for the two-per-row Grid layout.
  final String? gridImageUrl;

  /// Chip colour as #RRGGBB; null uses the brand red.
  final String? chipColor;
  final int order;
  final bool isActive;

  /// Deals the admin pinned to the slider at the top of this category, in order.
  final List<String> featuredCouponIds;

  factory Category.fromMap(String id, Map<String, dynamic> m) => Category(
        id: id,
        name: m['name'] as String? ?? '',
        icon: m['icon'] as String?,
        imageUrl: m['imageUrl'] as String?,
        gridImageUrl: m['gridImageUrl'] as String?,
        chipColor: m['chipColor'] as String?,
        order: readInt(m['order']),
        isActive: m['isActive'] as bool? ?? true,
        featuredCouponIds: readStrings(m['featuredCouponIds']),
      );

  Map<String, dynamic> toMap() =>
      {
        'name': name,
        'icon': icon,
        'imageUrl': imageUrl,
        'gridImageUrl': gridImageUrl,
        'chipColor': chipColor,
        'order': order,
        'isActive': isActive,
        'featuredCouponIds': featuredCouponIds,
      };
}
