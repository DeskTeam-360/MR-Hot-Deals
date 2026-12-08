import 'package:shared_models/shared_models.dart';
import 'package:test/test.dart';

void main() {
  test('Coupon round-trips through map', () {
    final c = Coupon.fromMap('c1', {
      'storeId': 's1',
      'title': 'Free Kids Meal',
      'cooldownDays': 7,
      'allowedWeekdays': [1],
      'status': 'published',
      'quota': 10,
      'usedCount': 4,
    });
    expect(c.isFree, isTrue);
    expect(c.status, CouponStatus.published);
    expect(c.quotaProgress, closeTo(0.4, 1e-9));
    expect(Coupon.fromMap('c1', c.toMap()).cooldownDays, 7);
  });

  test('haversine distance', () {
    expect(haversineKm(0, 0, 0, 1), closeTo(111.19, 0.1));
    expect(haversineKm(33.7, -116.2, 33.7, -116.2), 0);
  });

  test('opening hours, including past midnight', () {
    final l = StoreLocation.fromMap('l', 's', {
      'openingHours': {'mon': {'open': '18:00', 'close': '02:00'}},
    });
    expect(l.isOpenAt(DateTime(2026, 12, 7, 19)), isTrue); // Monday
    expect(l.isOpenAt(DateTime(2026, 12, 8, 1)), isTrue); // Tue 01:00
    expect(l.isOpenAt(DateTime(2026, 12, 8, 3)), isFalse);
    expect(StoreLocation.fromMap('l', 's', {}).isOpenAt(DateTime.now()), isNull);
  });
}
