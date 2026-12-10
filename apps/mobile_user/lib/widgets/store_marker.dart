import 'package:flutter/material.dart';

import '../core/theme.dart';
import 'brand_header.dart' show Pill;

const premiumGold = Color(0xFFE8A317);

/// Map marker icons an admin can give a store (keys match the web admin).
const _icons = <String, IconData>{
  'food': Icons.restaurant,
  'cafe': Icons.local_cafe,
  'bar': Icons.local_bar,
  'shopping': Icons.shopping_bag,
  'beauty': Icons.spa,
  'fitness': Icons.fitness_center,
  'fun': Icons.celebration,
  'star': Icons.star,
};

/// The icon for a store's map marker, or null for the default pin.
IconData? storeMapIcon(String? key, {bool premium = false}) => _icons[key] ?? (premium ? Icons.star : null);

/// Round marker with a special icon; gold for premium stores.
class StoreMarker extends StatelessWidget {
  const StoreMarker({super.key, required this.icon, this.premium = false, this.selected = false});
  final IconData icon;
  final bool premium;
  final bool selected;

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: premium ? premiumGold : AppColors.red,
          border: Border.all(color: Colors.white, width: selected ? 3 : 2),
          boxShadow: const [BoxShadow(blurRadius: 5, color: Colors.black26)],
        ),
        child: Icon(icon, color: Colors.white, size: selected ? 24 : 20),
      );
}

class PremiumPill extends StatelessWidget {
  const PremiumPill({super.key});

  @override
  Widget build(BuildContext context) => const Pill('\u2605 PREMIUM', color: Colors.white, background: premiumGold);
}
