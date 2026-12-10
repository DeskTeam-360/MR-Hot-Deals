import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/links.dart';
import '../../core/theme.dart';

String _clock(String hhmm) {
  final p = hhmm.split(':');
  final h = int.tryParse(p.first) ?? 0;
  final m = p.length > 1 ? p[1] : '00';
  return '${h % 12 == 0 ? 12 : h % 12}:$m ${h < 12 ? 'AM' : 'PM'}';
}

/// "Today 9:00 AM – 5:00 PM", "Closed today", or null when the store has no hours.
String? todayHours(StoreLocation l, DateTime now) {
  const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  if (!days.any((d) => l.openingHours[d] != null)) return null;
  final t = l.openingHours[days[now.weekday - 1]] as Map?;
  if (t == null) return 'Closed today';
  return 'Today ${_clock(t['open'] as String)} – ${_clock(t['close'] as String)}';
}

class LocationTile extends StatelessWidget {
  const LocationTile({super.key, required this.location});
  final StoreLocation location;

  @override
  Widget build(BuildContext context) {
    final open = location.isOpenAt(DateTime.now());
    return Card(
      color: AppColors.surface,
      elevation: 0,
      child: ListTile(
        dense: true,
        leading: const Icon(Icons.location_on, color: AppColors.red),
        title: Text(location.address, style: const TextStyle(fontWeight: FontWeight.w600)),
        subtitle: Text.rich(TextSpan(children: [
          TextSpan(text: '${location.city}, ${location.state} ${location.zip}'),
          if (todayHours(location, DateTime.now()) != null) TextSpan(text: '\n${todayHours(location, DateTime.now())}'),
          if (open != null)
            TextSpan(
              text: open ? '  • Open now' : '  • Closed',
              style: TextStyle(color: open ? Colors.green.shade700 : AppColors.muted, fontWeight: FontWeight.w600),
            ),
        ])),
        trailing: const Icon(Icons.chevron_right),
        onTap: () => openLink(
            context,
            location.hasCoordinates
                ? directionsUrl(location.lat, location.lng)
                : addressUrl('${location.address}, ${location.city}, ${location.state} ${location.zip}')),
      ),
    );
  }
}
