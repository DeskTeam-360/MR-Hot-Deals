import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../core/links.dart';

/// Icons a merchant can choose for a store button (keys match the web editor).
const _kinds = <String, (IconData, String)>{
  'call': (Icons.call, 'Call'),
  'website': (Icons.public, 'Website'),
  'menu': (Icons.description_outlined, 'View Menu'),
  'instagram': (Icons.camera_alt_outlined, 'Instagram'),
  'tiktok': (Icons.music_note, 'TikTok'),
  'facebook': (Icons.groups_outlined, 'Facebook'),
  'whatsapp': (Icons.chat_bubble_outline, 'WhatsApp'),
  'youtube': (Icons.play_circle_outline, 'YouTube'),
  'email': (Icons.mail_outline, 'Email'),
  'order': (Icons.shopping_bag_outlined, 'Order online'),
  'reserve': (Icons.event_available, 'Reserve'),
  'directions': (Icons.directions, 'Directions'),
};

String _digits(String v) => v.replaceAll(RegExp(r'[^0-9+]'), '');

String _urlFor(String kind, String value) => switch (kind) {
      'call' => 'tel:${_digits(value)}',
      'email' => 'mailto:$value',
      'whatsapp' => 'https://wa.me/${_digits(value).replaceAll('+', '')}',
      _ => webUrl(value),
    };

/// The buttons under a store's name: the merchant's own list, or the older
/// phone / website / menu / instagram fields for stores that never set one.
List<(IconData, String, String)> storeActions(Store store) {
  final out = <(IconData, String, String)>[];
  for (final l in store.links) {
    final kind = l['icon'] as String? ?? '', value = (l['value'] as String?)?.trim() ?? '';
    final k = _kinds[kind];
    if (k == null || value.isEmpty) continue;
    final label = (l['label'] as String?)?.trim();
    out.add((k.$1, label == null || label.isEmpty ? k.$2 : label, _urlFor(kind, value)));
  }
  if (out.isNotEmpty || store.links.isNotEmpty) return out;
  return [
    if (store.phone != null) (Icons.call, 'Call', _urlFor('call', store.phone!)),
    if (store.website != null) (Icons.public, 'Website', _urlFor('website', store.website!)),
    if (store.menuUrl != null) (Icons.description_outlined, 'View Menu', _urlFor('menu', store.menuUrl!)),
    if (store.instagram != null) (Icons.camera_alt_outlined, 'Instagram', _urlFor('instagram', store.instagram!)),
  ];
}
