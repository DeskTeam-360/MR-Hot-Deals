import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../widgets/date_filter.dart';
import 'providers.dart';

class NotificationsFilter extends Notifier<DateFilter> {
  @override
  DateFilter build() => DateFilter.last(30);
  void set(DateFilter f) => state = f;
}

final notificationsFilterProvider = NotifierProvider<NotificationsFilter, DateFilter>(NotificationsFilter.new);

Query<Map<String, dynamic>> _within(Query<Map<String, dynamic>> q, DateFilter f) {
  var out = q.where('sentAt', isGreaterThanOrEqualTo: f.from);
  if (f.to != null) out = out.where('sentAt', isLessThan: f.to);
  return out.orderBy('sentAt', descending: true);
}

/// One push notification the buyer can see in the in-app list.
class AppNotification {
  const AppNotification({required this.id, required this.title, required this.body, this.areaId, this.couponId, this.storeId, this.imageUrl, this.sentAt});
  final String id;
  final String title;
  final String body;
  final String? areaId;
  final String? couponId;
  final String? storeId;
  final String? imageUrl;
  final DateTime? sentAt;

  factory AppNotification.fromDoc(String id, Map<String, dynamic> m) => AppNotification(
        id: id,
        title: m['title'] as String? ?? '',
        body: m['body'] as String? ?? '',
        areaId: m['areaId'] as String?,
        couponId: m['couponId'] as String?,
        storeId: m['storeId'] as String?,
        imageUrl: m['imageUrl'] as String?,
        sentAt: m['sentAt'] is Timestamp ? (m['sentAt'] as Timestamp).toDate() : readDate(m['sentAt']),
      );
}

List<AppNotification> _parse(QuerySnapshot<Map<String, dynamic>> q) =>
    [for (final d in q.docs) AppNotification.fromDoc(d.id, d.data())];

final _broadcastProvider = StreamProvider<List<AppNotification>>((ref) => _within(
      FirebaseFirestore.instance.collection('notifications').where('target', whereIn: ['all', 'area']),
      ref.watch(notificationsFilterProvider),
    ).snapshots().map(_parse));

final _personalProvider = StreamProvider<List<AppNotification>>((ref) {
  final uid = ref.watch(authProvider).value?.uid;
  if (uid == null) return Stream.value(const []);
  return _within(FirebaseFirestore.instance.collection('notifications').where('userId', isEqualTo: uid), ref.watch(notificationsFilterProvider))
      .snapshots()
      .map(_parse);
});

/// Broadcasts for everyone or the chosen area, plus ones sent to this user; newest first.
final notificationsProvider = Provider<AsyncValue<List<AppNotification>>>((ref) {
  final areaId = ref.watch(selectedAreaProvider);
  final broadcast = ref.watch(_broadcastProvider);
  final personal = ref.watch(_personalProvider);
  if (broadcast.hasError) return AsyncValue.error(broadcast.error!, broadcast.stackTrace ?? StackTrace.current);
  if (!broadcast.hasValue) return const AsyncValue.loading();
  final all = [
    for (final n in broadcast.value!)
      if (n.areaId == null || areaId == null || n.areaId == areaId) n,
    ...?personal.value,
  ]..sort((a, b) => (b.sentAt ?? DateTime(0)).compareTo(a.sentAt ?? DateTime(0)));
  return AsyncValue.data(all);
});

/// When the buyer last opened "Mark all read". Remembered between launches.
class NotificationsReadAt extends Notifier<DateTime?> {
  static const _key = 'notificationsReadAt';

  @override
  DateTime? build() {
    SharedPreferences.getInstance().then((p) {
      final ms = p.getInt(_key);
      if (ms != null) state = DateTime.fromMillisecondsSinceEpoch(ms);
    });
    return null;
  }

  Future<void> markAllRead() async {
    final now = DateTime.now();
    state = now;
    await (await SharedPreferences.getInstance()).setInt(_key, now.millisecondsSinceEpoch);
  }
}

final notificationsReadAtProvider = NotifierProvider<NotificationsReadAt, DateTime?>(NotificationsReadAt.new);
