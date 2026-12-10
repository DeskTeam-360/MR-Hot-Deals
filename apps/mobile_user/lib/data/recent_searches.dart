import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The last few searches, newest first. Remembered between launches.
class RecentSearches extends Notifier<List<String>> {
  static const _key = 'recentSearches';
  static const _max = 5;

  @override
  List<String> build() {
    SharedPreferences.getInstance().then((p) => state = p.getStringList(_key) ?? const []);
    return const [];
  }

  Future<void> add(String query) async {
    final q = query.trim();
    if (q.isEmpty) return;
    state = [q, ...state.where((s) => s.toLowerCase() != q.toLowerCase())].take(_max).toList();
    await (await SharedPreferences.getInstance()).setStringList(_key, state);
  }

  Future<void> clear() async {
    state = const [];
    await (await SharedPreferences.getInstance()).remove(_key);
  }
}

final recentSearchesProvider = NotifierProvider<RecentSearches, List<String>>(RecentSearches.new);
