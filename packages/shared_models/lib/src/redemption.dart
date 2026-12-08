import 'converters.dart';

class Redemption {
  const Redemption({
    required this.id,
    required this.userId,
    required this.userCouponId,
    required this.couponId,
    required this.storeId,
    required this.locationId,
    required this.staffUid,
    this.amountCredited = 0,
    this.redeemedAt,
  });

  final String id;
  final String userId;
  final String userCouponId;
  final String couponId;
  final String storeId;
  final String locationId;
  final String staffUid;

  /// Net amount (cents) credited to the store ledger after commission.
  final int amountCredited;
  final DateTime? redeemedAt;

  factory Redemption.fromMap(String id, Map<String, dynamic> m) => Redemption(
        id: id,
        userId: m['userId'] as String? ?? '',
        userCouponId: m['userCouponId'] as String? ?? '',
        couponId: m['couponId'] as String? ?? '',
        storeId: m['storeId'] as String? ?? '',
        locationId: m['locationId'] as String? ?? '',
        staffUid: m['staffUid'] as String? ?? '',
        amountCredited: readInt(m['amountCredited']),
        redeemedAt: readDate(m['redeemedAt']),
      );
}
