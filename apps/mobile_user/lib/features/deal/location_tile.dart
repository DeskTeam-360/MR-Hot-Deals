import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';

class LocationTile extends StatelessWidget {
  const LocationTile({super.key, required this.location});
  final StoreLocation location;

  @override
  Widget build(BuildContext context) => Card(
        color: AppColors.surface,
        elevation: 0,
        child: ListTile(
          dense: true,
          leading: const Icon(Icons.location_on, color: AppColors.red),
          title: Text(location.address,
              style: const TextStyle(fontWeight: FontWeight.w600)),
          subtitle:
              Text('${location.city}, ${location.state} ${location.zip}'),
          trailing: const Icon(Icons.chevron_right),
        ),
      );
}
