import 'package:flutter_test/flutter_test.dart';
import 'package:mrhotdeals_user/data/push.dart';

void main() {
  test('a tapped notification points at its deal, else its store', () {
    expect(Push.pathFor({'couponId': 'c1', 'storeId': 's1'}), '/deal/c1');
    expect(Push.pathFor({'storeId': 's1'}), '/store/s1');
    expect(Push.pathFor({}), isNull);
  });
}
