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

String directionsUrl(double lat, double lng) => 'https://www.openstreetmap.org/?mlat=$lat&mlon=$lng#map=17/$lat/$lng';
