import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../core/theme.dart';
import 'brand_header.dart' show ImageBox, Pill;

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

/// Does this store use its own pin instead of the brand "M" pin?
bool hasCustomPin(Store s) => s.premium || (s.mapIcon != null && s.mapIcon!.isNotEmpty);

/// Map pin whose face is the store's logo, its letters or an icon (set by an admin);
/// gold for premium stores.
class StorePin extends StatelessWidget {
  const StorePin({super.key, required this.store, this.selected = false});
  final Store store;
  final bool selected;

  static double widthFor(bool selected) => selected ? 46 : 38;
  static double heightFor(bool selected) => widthFor(selected) * 1.3;

  String get _letters {
    final l = store.mapLabel;
    if (l != null && l.isNotEmpty) return l.length > 2 ? l.substring(0, 2) : l;
    return store.name.isEmpty ? '?' : store.name.substring(0, 1).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final w = widthFor(selected), h = heightFor(selected);
    final color = store.premium ? premiumGold : AppColors.red;
    final face = w * 0.68;
    final kind = store.mapIcon ?? '';
    Widget content;
    if (kind == 'logo' && (store.logoUrl ?? '').isNotEmpty) {
      content = ImageBox(url: store.logoUrl, width: face, height: face);
    } else if (_icons.containsKey(kind) || (kind.isEmpty && store.premium)) {
      content = Icon(_icons[kind] ?? Icons.star, color: color, size: face * 0.62);
    } else {
      final text = _letters;
      content = Text(text, style: TextStyle(color: color, fontWeight: FontWeight.w900, fontSize: text.length > 1 ? face * 0.42 : face * 0.58, height: 1));
    }
    return SizedBox(
      width: w,
      height: h,
      child: CustomPaint(
        painter: _PinPainter(color),
        child: Stack(children: [
          Positioned(
            left: (w - face) / 2, top: (w - face) / 2, width: face, height: face,
            child: ClipOval(child: Container(color: Colors.white, alignment: Alignment.center, child: content)),
          ),
        ]),
      ),
    );
  }
}

class _PinPainter extends CustomPainter {
  _PinPainter(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final r = size.width / 2;
    final head = Path()..addOval(Rect.fromCircle(center: Offset(r, r), radius: r - 1));
    final tail = Path()
      ..moveTo(r - r * 0.78, r + r * 0.62)
      ..lineTo(r + r * 0.78, r + r * 0.62)
      ..lineTo(r, size.height - 1)
      ..close();
    final pin = Path.combine(PathOperation.union, head, tail);
    canvas.drawShadow(pin, Colors.black54, 3, true);
    canvas.drawPath(pin, Paint()..color = color);
    canvas.drawPath(pin, Paint()..color = Colors.white..style = PaintingStyle.stroke..strokeWidth = 2);
  }

  @override
  bool shouldRepaint(_PinPainter old) => old.color != color;
}

class PremiumPill extends StatelessWidget {
  const PremiumPill({super.key});

  @override
  Widget build(BuildContext context) => const Pill('\u2605 PREMIUM', color: Colors.white, background: premiumGold);
}
