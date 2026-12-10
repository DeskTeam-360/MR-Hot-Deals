import 'converters.dart';

class Category {
  const Category({
    required this.id,
    required this.name,
    this.icon,
    this.imageUrl,
    this.order = 0,
    this.isActive = true,
  });

  final String id;
  final String name;
  final String? icon;
  final String? imageUrl;
  final int order;
  final bool isActive;

  factory Category.fromMap(String id, Map<String, dynamic> m) => Category(
        id: id,
        name: m['name'] as String? ?? '',
        icon: m['icon'] as String?,
        imageUrl: m['imageUrl'] as String?,
        order: readInt(m['order']),
        isActive: m['isActive'] as bool? ?? true,
      );

  Map<String, dynamic> toMap() =>
      {'name': name, 'icon': icon, 'imageUrl': imageUrl, 'order': order, 'isActive': isActive};
}
