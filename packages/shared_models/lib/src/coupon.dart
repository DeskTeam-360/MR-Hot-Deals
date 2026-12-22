import 'converters.dart';

enum CouponStatus { draft, pendingReview, published, rejected, ended, paused, retiring }

enum DiscountType { percent, fixed, freeItem, bogo }

class Coupon {
  const Coupon({
    required this.id,
    required this.storeId,
    required this.title,
    this.subtitle,
    this.images = const [],
    this.conditions = const [],
    this.badges = const [],
    this.price = 0,
    this.faceValue,
    this.minSpend,
    this.usage = 'any',
    this.currency = 'usd',
    this.discountType = DiscountType.freeItem,
    this.discountValue = 0,
    this.cooldownDays,
    this.oneTimeOnly = false,
    this.buyAgain = false,
    this.combinable = false,
    this.allowedWeekdays = const [],
    this.locationIds = const [],
    this.categoryIds = const [],
    this.newUserOnly = false,
    this.memberPlanIds = const [],
    this.memberPrice,
    this.nonMembersOnly = false,
    this.startAt,
    this.endAt,
    this.quota,
    this.usedCount = 0,
    this.status = CouponStatus.draft,
    this.rejectReason,
    this.createdBy,
    this.createdAt,
  });

  final String id;
  final String storeId;
  final String title; // "Free Kids Meal"
  final String? subtitle; // "With the purchase of $20 or more"
  final List<String> images;

  /// Human readable rules shown on the detail screen.
  final List<String> conditions;

  /// Short chips, e.g. "Monday Only", "Every 7 Days".
  final List<String> badges;

  /// Price in the smallest currency unit (cents). 0 = free to claim.
  final int price;

  /// Regular value in cents (what the buyer would normally pay). null = unknown.
  final int? faceValue;

  /// Minimum spend in cents to use the deal. null = none.
  final int? minSpend;

  /// 'any' | 'both' | 'dineIn' | 'takeout'.
  final String usage;
  final String currency;
  final DiscountType discountType;
  final num discountValue;

  /// Days a user must wait between redemptions. null = no cooldown.
  final int? cooldownDays;
  final bool oneTimeOnly;

  /// Paid deals: once a copy is used or expired the customer may buy another.
  final bool buyAgain;
  final bool combinable;

  /// ISO weekdays (1=Mon..7=Sun) the coupon may be redeemed. Empty = any day.
  final List<int> allowedWeekdays;

  /// Participating store locations. Empty = all locations of the store.
  final List<String> locationIds;
  final List<String> categoryIds;
  final bool newUserOnly;

  /// Store plans that unlock this deal. Empty = open to everyone.
  final List<String> memberPlanIds;

  /// Lower price in cents for members of the store. null = same price for all.
  final int? memberPrice;

  /// Hidden from members: a deal to win new ones.
  final bool nonMembersOnly;
  final DateTime? startAt;
  final DateTime? endAt;

  /// Max total redemptions. null = unlimited.
  final int? quota;
  final int usedCount;
  final CouponStatus status;
  final String? rejectReason;
  final String? createdBy;
  final DateTime? createdAt;

  bool get isFree => price == 0;

  /// What the buyer saves, in cents: regular value minus price paid.
  int get saving => faceValue == null || faceValue! <= price ? 0 : faceValue! - price;
  double get quotaProgress =>
      quota == null || quota == 0 ? 0 : (usedCount / quota!).clamp(0, 1);

  factory Coupon.fromMap(String id, Map<String, dynamic> m) => Coupon(
        id: id,
        storeId: m['storeId'] as String? ?? '',
        title: m['title'] as String? ?? '',
        subtitle: m['subtitle'] as String?,
        images: readStrings(m['images']),
        conditions: readStrings(m['conditions']),
        badges: readStrings(m['badges']),
        price: readInt(m['price']),
        faceValue: (m['faceValue'] as num?)?.toInt(),
        minSpend: (m['minSpend'] as num?)?.toInt(),
        usage: m['usage'] as String? ?? 'any',
        currency: m['currency'] as String? ?? 'usd',
        discountType: readEnum(
            DiscountType.values, m['discountType'], DiscountType.freeItem),
        discountValue: m['discountValue'] as num? ?? 0,
        cooldownDays: (m['cooldownDays'] as num?)?.toInt(),
        oneTimeOnly: m['oneTimeOnly'] as bool? ?? false,
        buyAgain: m['buyAgain'] as bool? ?? false,
        combinable: m['combinable'] as bool? ?? false,
        allowedWeekdays: (m['allowedWeekdays'] as List?)
                ?.whereType<num>()
                .map((e) => e.toInt())
                .toList() ??
            const [],
        locationIds: readStrings(m['locationIds']),
        categoryIds: readStrings(m['categoryIds']),
        newUserOnly: m['newUserOnly'] as bool? ?? false,
        memberPlanIds: readStrings(m['memberPlanIds']),
        memberPrice: (m['memberPrice'] as num?)?.toInt(),
        nonMembersOnly: m['nonMembersOnly'] as bool? ?? false,
        startAt: readDate(m['startAt']),
        endAt: readDate(m['endAt']),
        quota: (m['quota'] as num?)?.toInt(),
        usedCount: readInt(m['usedCount']),
        status:
            readEnum(CouponStatus.values, m['status'], CouponStatus.draft),
        rejectReason: m['rejectReason'] as String?,
        createdBy: m['createdBy'] as String?,
        createdAt: readDate(m['createdAt']),
      );

  Map<String, dynamic> toMap() => {
        'storeId': storeId,
        'title': title,
        'subtitle': subtitle,
        'images': images,
        'conditions': conditions,
        'badges': badges,
        'price': price,
        'faceValue': faceValue,
        'minSpend': minSpend,
        'usage': usage,
        'currency': currency,
        'discountType': discountType.name,
        'discountValue': discountValue,
        'cooldownDays': cooldownDays,
        'oneTimeOnly': oneTimeOnly,
        'buyAgain': buyAgain,
        'combinable': combinable,
        'allowedWeekdays': allowedWeekdays,
        'locationIds': locationIds,
        'categoryIds': categoryIds,
        'newUserOnly': newUserOnly,
        'memberPlanIds': memberPlanIds,
        'memberPrice': memberPrice,
        'nonMembersOnly': nonMembersOnly,
        'startAt': startAt,
        'endAt': endAt,
        'quota': quota,
        'usedCount': usedCount,
        'status': status.name,
        'rejectReason': rejectReason,
        'createdBy': createdBy,
      };
}
