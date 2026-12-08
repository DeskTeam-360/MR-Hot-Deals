import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/links.dart';
import '../../core/theme.dart';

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
          if (open != null)
            TextSpan(
              text: open ? '  • Open now' : '  • Closed',
              style: TextStyle(color: open ? Colors.green.shade700 : AppColors.muted, fontWeight: FontWeight.w600),
            ),
        ])),
        trailing: const Icon(Icons.chevron_right),
        onTap: location.hasCoordinates ? () => openLink(context, directionsUrl(location.lat, location.lng)) : null,
      ),
    );
  }
}
