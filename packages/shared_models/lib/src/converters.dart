/// Helpers to read loosely-typed Firestore maps without depending on the
/// cloud_firestore package (so this package stays pure Dart).
///
/// Timestamps are expected to be converted to [DateTime] by the app layer
/// before calling `fromMap` (see `normalizeFirestore` in each app), or passed
/// as ISO strings / millisecond ints.
DateTime? readDate(Object? v) {
  if (v == null) return null;
  if (v is DateTime) return v;
  if (v is int) return DateTime.fromMillisecondsSinceEpoch(v);
  if (v is String) return DateTime.tryParse(v);
  return null;
}

List<String> readStrings(Object? v) =>
    v is List ? v.whereType<String>().toList() : const [];

double readDouble(Object? v, [double fallback = 0]) =>
    v is num ? v.toDouble() : fallback;

int readInt(Object? v, [int fallback = 0]) => v is num ? v.toInt() : fallback;

T readEnum<T extends Enum>(List<T> values, Object? v, T fallback) =>
    values.firstWhere((e) => e.name == v, orElse: () => fallback);
