import 'package:flutter/material.dart';

import '../core/theme.dart';

/// Red top bar with the wordmark, optional back & bookmark buttons.
class BrandBar extends StatelessWidget implements PreferredSizeWidget {
  const BrandBar({super.key, this.showBack = true, this.actions});
  final bool showBack;
  final List<Widget>? actions;

  @override
  Size get preferredSize => const Size.fromHeight(64);

  @override
  Widget build(BuildContext context) => AppBar(
        automaticallyImplyLeading: showBack,
        title: const Wordmark(),
        actions: actions,
      );
}

class Wordmark extends StatelessWidget {
  const Wordmark({super.key, this.size = 26});
  final double size;

  @override
  Widget build(BuildContext context) => Text(
        'Mr. Hot Deals',
        style: TextStyle(
          color: Colors.white,
          fontSize: size,
          fontWeight: FontWeight.w900,
          fontStyle: FontStyle.italic,
          letterSpacing: -0.5,
        ),
      );
}

/// Placeholder image block until real images come from Storage.
class ImageBox extends StatelessWidget {
  const ImageBox({super.key, this.url, this.icon = Icons.restaurant, this.height});
  final String? url;
  final IconData icon;
  final double? height;

  @override
  Widget build(BuildContext context) => Container(
        height: height,
        color: AppColors.redSoft,
        alignment: Alignment.center,
        child: url == null
            ? Icon(icon, color: AppColors.red, size: 40)
            : Image.network(url!, fit: BoxFit.cover, width: double.infinity),
      );
}

class Chip2 extends StatelessWidget {
  const Chip2(this.label, {super.key});
  final String label;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        decoration: BoxDecoration(
          color: AppColors.redSoft,
          borderRadius: BorderRadius.circular(20),
        ),
        child: Text(label,
            style: const TextStyle(fontSize: 10, color: AppColors.red)),
      );
}
