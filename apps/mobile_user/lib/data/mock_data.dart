import 'package:shared_models/shared_models.dart';

/// Sample data used until Firebase is wired up. Mirrors the Figma mockups.
abstract final class Mock {
  static const categories = [
    Category(id: 'food', name: 'Food & Drink', icon: 'restaurant'),
    Category(id: 'dessert', name: 'Dessert', icon: 'icecream'),
    Category(id: 'beauty', name: 'Beauty & Spa', icon: 'spa'),
    Category(id: 'fun', name: 'Activities', icon: 'attractions'),
  ];

  static const stores = [
    Store(
      id: 'joes-sushi',
      name: "Joe's Sushi",
      ownerUid: 'demo',
      tags: ['Sushi', 'Happy Hour'],
      categoryIds: ['food'],
      phone: '+17605550100',
      website: 'https://example.com',
      status: StoreStatus.approved,
    ),
    Store(
      id: 'froyo-house',
      name: 'Froyo House',
      ownerUid: 'demo',
      tags: ['Frozen Yogurt'],
      categoryIds: ['dessert'],
      status: StoreStatus.approved,
    ),
    Store(
      id: 'leddo-pizza',
      name: 'Leddo Pizza',
      ownerUid: 'demo',
      tags: ['Pizza'],
      categoryIds: ['food'],
      status: StoreStatus.approved,
    ),
  ];

  static const locations = [
    StoreLocation(
      id: 'l1', storeId: 'joes-sushi', address: '40100 Washington St. #131',
      city: 'Bermuda Dunes', state: 'CA', zip: '92203',
      lat: 33.7417, lng: -116.2911, geohash: '9qj5',
    ),
    StoreLocation(
      id: 'l2', storeId: 'joes-sushi', address: '83103 Avenue 48, Suite 1F',
      city: 'Coachella', state: 'CA', zip: '92236',
      lat: 33.6936, lng: -116.1864, geohash: '9qj5',
    ),
    StoreLocation(
      id: 'l3', storeId: 'froyo-house', address: '72840 Hwy 111',
      city: 'Palm Desert', state: 'CA', zip: '92260',
      lat: 33.7222, lng: -116.3745, geohash: '9qj5',
    ),
    StoreLocation(
      id: 'l4', storeId: 'leddo-pizza', address: '78000 Fred Waring Dr',
      city: 'Palm Desert', state: 'CA', zip: '92211',
      lat: 33.7390, lng: -116.3200, geohash: '9qj5',
    ),
  ];

  static const coupons = [
    Coupon(
      id: 'kids-meal', storeId: 'joes-sushi', title: 'Free Kids Meal',
      subtitle: r'With the purchase of $20 or more',
      conditions: ['For kids 12 & under', 'Monday only',
        'Redeemable once every 7 days (from your last redemption)',
        'Dine in only', 'Cannot be combined with any other offer.'],
      badges: ['Monday Only', 'Every 7 Days'],
      cooldownDays: 7, allowedWeekdays: [1], locationIds: ['l1', 'l2'],
      status: CouponStatus.published,
    ),
    Coupon(
      id: 'bogo-roll', storeId: 'joes-sushi', title: 'Buy One Get One Free',
      subtitle: 'Any Specialty or Traditional Rolls', badges: ['One-time Deal'],
      oneTimeOnly: true, price: 299, discountType: DiscountType.bogo,
      status: CouponStatus.published,
    ),
    Coupon(
      id: 'froyo-25', storeId: 'froyo-house', title: '25% Off Total Purchase',
      discountType: DiscountType.percent, discountValue: 25, newUserOnly: true,
      quota: 100, usedCount: 62, status: CouponStatus.published,
    ),
    Coupon(
      id: 'pizza-8', storeId: 'leddo-pizza', title: 'Free 8" Pizza',
      newUserOnly: true, quota: 50, usedCount: 41,
      status: CouponStatus.published,
    ),
  ];

  static const campaigns = [
    Campaign(
      id: 'new-user', title: 'New User Special Treats',
      couponIds: ['froyo-25', 'pizza-8'], audience: CampaignAudience.newUser,
    ),
  ];

  static const wallet = [
    UserCoupon(id: 'uc1', userId: 'me', couponId: 'kids-meal', storeId: 'joes-sushi'),
    UserCoupon(id: 'uc2', userId: 'me', couponId: 'bogo-roll', storeId: 'joes-sushi',
        status: UserCouponStatus.redeemed),
  ];
}
