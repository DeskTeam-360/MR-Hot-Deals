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
}
