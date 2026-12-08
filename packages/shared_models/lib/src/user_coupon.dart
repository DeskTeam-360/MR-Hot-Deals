import 'converters.dart';

enum UserCouponStatus { active, redeemed, expired, refunded }

/// A coupon owned by a user (their wallet). Created by Cloud Functions only:
/// on free claim, or on Stripe `payment_intent.succeeded`.
class UserCoupon {
  const UserCoupon({
    required this.id,
    required this.userId,
    required this.couponId,
    required this.storeId,
    this.orderId,
    this.status = UserCouponStatus.active,
    this.acquiredAt,
    this.redeemedAt,
    this.nextAvailableAt,
  });

  final String id;
  final String userId;
  final String couponId;
  final String storeId;
  final String? orderId;
  final UserCouponStatus status;
  final DateTime? acquiredAt;
  final DateTime? redeemedAt;

  /// For cooldown coupons: when the user may redeem again.
  final DateTime? nextAvailableAt;

  factory UserCoupon.fromMap(String id, Map<String, dynamic> m) => UserCoupon(
        id: id,
        userId: m['userId'] as String? ?? '',
        couponId: m['couponId'] as String? ?? '',
        storeId: m['storeId'] as String? ?? '',
        orderId: m['orderId'] as String?,
        status: readEnum(
            UserCouponStatus.values, m['status'], UserCouponStatus.active),
        acquiredAt: readDate(m['acquiredAt']),
        redeemedAt: readDate(m['redeemedAt']),
        nextAvailableAt: readDate(m['nextAvailableAt']),
      );
}
