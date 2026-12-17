import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'catalog.dart';

FirebaseFirestore get _db => FirebaseFirestore.instance;

/// Firestore values -> plain Dart values understood by shared_models.
Map<String, dynamic> plain(Map<String, dynamic> m) => m.map((k, v) => MapEntry(k, _plain(v)));
dynamic _plain(dynamic v) => switch (v) {
      Timestamp t => t.toDate(),
      Map m => plain(m.cast<String, dynamic>()),
      List l => l.map(_plain).toList(),
      _ => v,
    };

Stream<List<T>> _list<T>(Query<Map<String, dynamic>> q, T Function(String id, Map<String, dynamic>) build) =>
    q.snapshots().map((s) => [for (final d in s.docs) build(d.id, plain(d.data()))]);

final storesProvider = StreamProvider<List<Store>>(
    (_) => _list(_db.collection(Col.stores).where('status', isEqualTo: 'approved'), Store.fromMap));

final couponsProvider = StreamProvider<List<Coupon>>(
    (_) => _list(_db.collection(Col.coupons).where('status', isEqualTo: 'published'), Coupon.fromMap));

final locationsProvider = StreamProvider<List<StoreLocation>>((_) => _db
    .collectionGroup(Col.locations)
    .snapshots()
    .map((s) => [for (final d in s.docs) StoreLocation.fromMap(d.id, d.reference.parent.parent!.id, plain(d.data()))]));

final categoriesProvider = StreamProvider<List<Category>>((_) => _list(_db.collection(Col.categories), Category.fromMap)
    .map((l) => l.where((c) => c.isActive).toList()..sort((a, b) => a.order.compareTo(b.order))));

final campaignsProvider = StreamProvider<List<Campaign>>((_) => _list(_db.collection(Col.campaigns), Campaign.fromMap)
    .map((l) => l..sort((a, b) => a.order.compareTo(b.order))));

final areasProvider = StreamProvider<List<Area>>((_) => _db.collection('areas').orderBy('order').snapshots().map((s) => [
      for (final d in s.docs)
        if (d.data()['isActive'] != false)
          Area(
            id: d.id,
            name: d.data()['name'] as String? ?? '',
            lat: (d.data()['lat'] as num).toDouble(),
            lng: (d.data()['lng'] as num).toDouble(),
            radiusKm: (d.data()['radiusKm'] as num).toDouble(),
          ),
    ]));

/// How categories are laid out: 'grid' (two per row) or 'column' (one wide card per row). Set in the admin.
final categoriesLayoutProvider = StreamProvider<String>(
    (_) => _db.doc('appConfig/categories').snapshots().map((d) => d.data()?['layout'] == 'column' ? 'column' : 'grid'));

/// Areas switched off in the admin: listed in the area picker as "Coming soon".
final comingSoonAreasProvider = StreamProvider<List<String>>((_) => _db.collection('areas').orderBy('order').snapshots().map((s) => [
      for (final d in s.docs)
        if (d.data()['isActive'] == false) d.data()['name'] as String? ?? '',
    ].where((n) => n.isNotEmpty).toList()));

final homeSectionsProvider = StreamProvider<List<HomeSection>>((_) => _db.doc('appConfig/home').snapshots().map((d) {
      final raw = d.data()?['sections'] as List?;
      if (raw == null) return HomeSection.defaults;
      return [
        for (final s in raw.cast<Map>())
          if (s['enabled'] != false)
            HomeSection(
              type: s['type'] as String? ?? '',
              title: s['title'] as String? ?? '',
              subtitle: (s['subtitle'] as String?)?.trim().isEmpty ?? true ? null : (s['subtitle'] as String).trim(),
              campaignId: s['campaignId'] as String?,
              couponIds: (s['couponIds'] as List?)?.cast<String>() ?? const [],
              imageUrl: s['imageUrl'] as String?,
              slides: _slides(s),
              layout: s['layout'] as String?,
              startAt: readDate(s['startAt']),
              endAt: readDate(s['endAt']),
            ),
      ];
    }));

List<BannerSlide> _slides(Map s) {
  final raw = s['slides'];
  if (raw is! List) {
    final one = s['imageUrl'] as String?;
    return one == null || one.isEmpty ? const [] : [BannerSlide(imageUrl: one)];
  }
  return [
    for (final m in raw.whereType<Map>())
      if (((m['imageUrl'] as String?) ?? '').isNotEmpty)
        BannerSlide(
          imageUrl: m['imageUrl'] as String,
          dealId: m['kind'] == 'deal' && (m['targetId'] ?? '') != '' ? m['targetId'] as String : null,
          storeId: m['kind'] == 'store' && (m['targetId'] ?? '') != '' ? m['targetId'] as String : null,
        ),
  ];
}

/// Area chosen by the user; null = all areas. Remembered between launches.
class SelectedArea extends Notifier<String?> {
  static const _key = 'areaId';

  @override
  String? build() {
    SharedPreferences.getInstance().then((p) => state = p.getString(_key));
    return null;
  }

  Future<void> select(String? id) async {
    state = id;
    final p = await SharedPreferences.getInstance();
    id == null ? await p.remove(_key) : await p.setString(_key, id);
  }
}

final selectedAreaProvider = NotifierProvider<SelectedArea, String?>(SelectedArea.new);

/// Whether the app may use the device location. Remembered between launches.
class LocationSharing extends Notifier<bool> {
  static const _key = 'locationSharing';

  @override
  bool build() {
    SharedPreferences.getInstance().then((p) => state = p.getBool(_key) ?? true);
    return true;
  }

  Future<void> set(bool on) async {
    state = on;
    await (await SharedPreferences.getInstance()).setBool(_key, on);
  }
}

final locationSharingProvider = NotifierProvider<LocationSharing, bool>(LocationSharing.new);

/// The signed-in user's profile document (phone, alert preferences), or null.
final userDocProvider = StreamProvider<Map<String, dynamic>?>((ref) {
  final uid = ref.watch(authProvider).value?.uid;
  if (uid == null) return Stream.value(null);
  return _db.collection('users').doc(uid).snapshots().map((d) => d.data());
});

/// Device position, or null when unavailable / not permitted / sharing is off.
final positionProvider = FutureProvider<LatLngPoint?>((ref) async {
  if (!ref.watch(locationSharingProvider)) return null;
  try {
    if (!await Geolocator.isLocationServiceEnabled()) return null;
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) permission = await Geolocator.requestPermission();
    if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) return null;
    try {
      final p = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.low, timeLimit: Duration(seconds: 15)));
      return (lat: p.latitude, lng: p.longitude);
    } catch (_) {
      // A fresh fix can time out indoors: fall back to the last one the phone knows.
      final last = await Geolocator.getLastKnownPosition();
      return last == null ? null : (lat: last.latitude, lng: last.longitude);
    }
  } catch (_) {
    return null;
  }
});

final catalogProvider = Provider<AsyncValue<Catalog>>((ref) {
  final stores = ref.watch(storesProvider);
  final coupons = ref.watch(couponsProvider);
  final locations = ref.watch(locationsProvider);
  for (final v in [stores, coupons, locations]) {
    if (v.hasError && !v.hasValue) return AsyncError(v.error!, v.stackTrace!);
    if (!v.hasValue) return const AsyncLoading();
  }
  final areaId = ref.watch(selectedAreaProvider);
  final areas = ref.watch(areasProvider).value ?? const <Area>[];
  return AsyncData(Catalog(
    stores: stores.value!,
    coupons: coupons.value!,
    locations: locations.value!,
    categories: ref.watch(categoriesProvider).value ?? const [],
    campaigns: ref.watch(campaignsProvider).value ?? const [],
    area: areas.where((a) => a.id == areaId).firstOrNull,
    position: ref.watch(positionProvider).value,
  ));
});

// ---- Signed-in user -------------------------------------------------------

final authProvider = StreamProvider<User?>((_) => FirebaseAuth.instance.authStateChanges());

final walletProvider = StreamProvider<List<UserCoupon>>((ref) {
  final uid = ref.watch(authProvider).value?.uid;
  if (uid == null) return Stream.value(const []);
  return _list(_db.collection(Col.userCoupons).where('userId', isEqualTo: uid), UserCoupon.fromMap).map((l) => l
    ..sort((a, b) => (b.acquiredAt ?? DateTime(0)).compareTo(a.acquiredAt ?? DateTime(0))));
});

/// Total saved (cents) across redeemed coupons: regular value minus price paid.
final totalSavingsProvider = Provider<int>((ref) {
  final wallet = ref.watch(walletProvider).value ?? const <UserCoupon>[];
  var total = 0;
  for (final w in wallet.where((w) => w.status == UserCouponStatus.redeemed || w.redeemedAt != null)) {
    total += ref.watch(couponDocProvider(w.couponId)).value?.saving ?? 0;
  }
  return total;
});

final savedDealsProvider = StreamProvider<List<String>>((ref) {
  final uid = ref.watch(authProvider).value?.uid;
  if (uid == null) return Stream.value(const []);
  return _db.collection(Col.users).doc(uid).snapshots().map((d) => (d.data()?['savedDealIds'] as List?)?.cast<String>() ?? const []);
});

/// Deals the signed-in user owns can end or be unpublished; load them directly.
final couponDocProvider = StreamProvider.family<Coupon?, String>((_, id) => _db
    .collection(Col.coupons)
    .doc(id)
    .snapshots()
    .map((d) => d.exists ? Coupon.fromMap(d.id, plain(d.data()!)) : null));

class Actions {
  static Future<void> toggleSaved(String couponId, bool saved) async {
    final uid = FirebaseAuth.instance.currentUser!.uid;
    await _db.collection(Col.users).doc(uid).set({
      'savedDealIds': saved ? FieldValue.arrayRemove([couponId]) : FieldValue.arrayUnion([couponId]),
    }, SetOptions(merge: true));
  }

  static Future<void> claim(String couponId) =>
      FirebaseFunctions.instance.httpsCallable('claimCoupon').call({'couponId': couponId});

  /// Creates the profile document once (used for reports and push).
  static Future<void> ensureProfile(User user, {String? name}) async {
    final ref = _db.collection(Col.users).doc(user.uid);
    if (!(await ref.get()).exists) {
      await ref.set({
        'displayName': name ?? user.displayName,
        'email': user.email,
        'isNewUser': true,
        'createdAt': FieldValue.serverTimestamp(),
      });
    }
  }
}
