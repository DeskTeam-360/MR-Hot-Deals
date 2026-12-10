import 'package:shared_models/shared_models.dart';

import 'catalog.dart';

/// What the search bar searches, depending on the page it was tapped on.
class SearchScope {
  const SearchScope({this.hint = 'Search pizza, nail salon, golf\u2026', this.pool, this.nearestFirst = false});

  /// Placeholder text, e.g. "Search in Food & Drink\u2026".
  final String hint;

  /// Restricts the search to these deals (null = every deal in the chosen area).
  final List<Coupon> Function(Catalog catalog)? pool;

  /// Closest businesses first instead of best match.
  final bool nearestFirst;
}
