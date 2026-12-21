import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/theme.dart';
import '../data/catalog.dart';
import '../data/providers.dart';

/// Red top bar with the wordmark.
class BrandBar extends StatelessWidget implements PreferredSizeWidget {
  const BrandBar({super.key, this.showBack = true, this.actions});
  final bool showBack;
  final List<Widget>? actions;

  @override
  Size get preferredSize => const Size.fromHeight(64);

  @override
  Widget build(BuildContext context) => AppBar(
        toolbarHeight: 64,
        automaticallyImplyLeading: showBack,
        title: const Wordmark(),
        actions: actions,
      );
}

class Wordmark extends StatelessWidget {
  const Wordmark({super.key, this.size = 26});
  final double size;

  @override
  Widget build(BuildContext context) => Image.asset(
        'assets/brand/logo_white.png',
        height: size * 1.7,
        fit: BoxFit.contain,
        alignment: Alignment.centerLeft,
        semanticLabel: 'Mr. Hot Deals',
      );
}

/// Network image with a soft placeholder.
class ImageBox extends StatelessWidget {
  const ImageBox({super.key, this.url, this.icon = Icons.local_offer_outlined, this.height, this.width});
  final String? url;
  final IconData icon;
  final double? height;
  final double? width;

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(
      height: height,
      width: width ?? double.infinity,
      color: AppColors.redSoft,
      alignment: Alignment.center,
      child: Icon(icon, color: AppColors.red, size: 32),
    );
    if (url == null || url!.isEmpty) return placeholder;
    return Image.network(
      url!,
      height: height,
      width: width ?? double.infinity,
      fit: BoxFit.cover,
      // On the web, Storage images lack CORS headers; show them as <img> elements.
      webHtmlElementStrategy: WebHtmlElementStrategy.prefer,
      errorBuilder: (_, _, _) => placeholder,
      loadingBuilder: (_, child, progress) => progress == null ? child : placeholder,
    );
  }
}

class Pill extends StatelessWidget {
  const Pill(this.label, {super.key, this.color = AppColors.red, this.background = AppColors.redSoft});
  final String label;
  final Color color;
  final Color background;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(20)),
        child: Text(label, style: TextStyle(fontSize: 10, color: color, fontWeight: FontWeight.w600)),
      );
}

class EmptyState extends StatelessWidget {
  const EmptyState(this.message, {super.key, this.icon = Icons.local_offer_outlined, this.action});
  final String message;
  final IconData icon;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(icon, size: 48, color: AppColors.muted),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)),
            if (action != null) Padding(padding: const EdgeInsets.only(top: 16), child: action!),
          ]),
        ),
      );
}

/// Builds with the catalog once loaded; shows loading / error otherwise.
class CatalogBuilder extends ConsumerWidget {
  const CatalogBuilder({super.key, required this.builder});
  final Widget Function(BuildContext context, Catalog catalog) builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) => ref.watch(catalogProvider).when(
        data: (c) => builder(context, c),
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => EmptyState(
          'Could not load deals. Check your connection.',
          icon: Icons.wifi_off,
          action: OutlinedButton(
            onPressed: () {
              ref.invalidate(storesProvider);
              ref.invalidate(couponsProvider);
              ref.invalidate(locationsProvider);
            },
            child: const Text('Try again'),
          ),
        ),
      );
}
