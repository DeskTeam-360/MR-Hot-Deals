import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_models/shared_models.dart';

import 'mock_data.dart';

/// Data access for the user app. Currently backed by [Mock]; swap the
/// implementation for Firestore queries (see Col in shared_models) once
/// Firebase is configured. Screens only depend on these providers.
class DealsRepository {
  List<Category> categories() => Mock.categories;
  List<Campaign> campaigns() => Mock.campaigns;
  List<Coupon> coupons() => Mock.coupons;
  List<StoreLocation> locations() => Mock.locations;
  List<UserCoupon> wallet() => Mock.wallet;

  Store store(String id) => Mock.stores.firstWhere((s) => s.id == id);
  Coupon coupon(String id) => Mock.coupons.firstWhere((c) => c.id == id);
  List<Coupon> couponsOf(String storeId) =>
      Mock.coupons.where((c) => c.storeId == storeId).toList();
  List<StoreLocation> locationsOf(String storeId) =>
      Mock.locations.where((l) => l.storeId == storeId).toList();
  List<StoreLocation> locationsForCoupon(Coupon c) => c.locationIds.isEmpty
      ? locationsOf(c.storeId)
      : Mock.locations.where((l) => c.locationIds.contains(l.id)).toList();
}

final dealsRepositoryProvider = Provider((_) => DealsRepository());
