import 'dart:math';

/// Great-circle distance in km (haversine). Mirrors `haversineKm` in the web app.
/// Use it to filter store locations inside an area (areas/{id}: lat, lng, radiusKm).
double haversineKm(double lat1, double lng1, double lat2, double lng2) {
  const r = 6371.0;
  const rad = pi / 180;
  final dLat = (lat2 - lat1) * rad;
  final dLng = (lng2 - lng1) * rad;
  final h = pow(sin(dLat / 2), 2) +
      cos(lat1 * rad) * cos(lat2 * rad) * pow(sin(dLng / 2), 2);
  return 2 * r * asin(min(1.0, sqrt(h)));
}
