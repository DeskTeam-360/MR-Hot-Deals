import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

Future<void> openLink(BuildContext context, String url) async {
  final messenger = ScaffoldMessenger.of(context);
  var ok = false;
  try {
    ok = await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
  } catch (_) {}
  if (!ok) messenger.showSnackBar(const SnackBar(content: Text('Could not open the link.')));
}

/// Accepts "example.com" as well as full URLs; only web links are allowed.
String webUrl(String value) => value.startsWith('http://') || value.startsWith('https://') ? value : 'https://$value';

/// Opens Google Maps (the Maps app when installed) with directions to the spot.
String directionsUrl(double lat, double lng) => 'https://www.google.com/maps/dir/?api=1&destination=$lat,$lng';

/// Same, for a location that has no coordinates yet.
String addressUrl(String address) => 'https://www.google.com/maps/search/?api=1&query=${Uri.encodeComponent(address)}';
