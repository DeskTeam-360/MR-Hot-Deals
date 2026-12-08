import 'package:flutter_test/flutter_test.dart';
import 'package:mrhotdeals_user/data/catalog.dart';
import 'package:shared_models/shared_models.dart';

void main() {
  const stores = [
    Store(id: 'near', name: 'Near Sushi', ownerUid: '', tags: ['Sushi']),
    Store(id: 'far', name: 'Far Pizza', ownerUid: ''),
  ];
  const locations = [
    StoreLocation(id: 'a', storeId: 'near', address: '', city: '', state: '', zip: '', lat: 33.72, lng: -116.29, geohash: ''),
    StoreLocation(id: 'b', storeId: 'far', address: '', city: '', state: '', zip: '', lat: 34.05, lng: -118.24, geohash: ''),
  ];
  final coupons = [
    const Coupon(id: 'n', storeId: 'near', title: 'Free Roll'),
    const Coupon(id: 'f', storeId: 'far', title: 'Free Slice'),
    Coupon(id: 'old', storeId: 'near', title: 'Expired', endAt: DateTime(2020)),
    const Coupon(id: 'orphan', storeId: 'suspended', title: 'Hidden'),
  ];

  Catalog build({Area? area, LatLngPoint? position}) => Catalog(
      stores: stores, locations: locations, coupons: coupons, categories: const [], campaigns: const [],
      area: area, position: position);

  test('hides expired deals and deals of unavailable stores', () {
    expect(build().allCoupons.map((c) => c.id).toSet(), {'n', 'f'});
  });

  test('area radius filters, position sorts by distance', () {
    const area = Area(id: 'cv', name: 'CV', lat: 33.72, lng: -116.29, radiusKm: 40);
    expect(build(area: area).nearby().map((c) => c.id), ['n']);
    expect(build(position: (lat: 34.05, lng: -118.24)).nearby().first.id, 'f');
  });

  test('search matches store name and tags', () {
    expect(build().search('sushi').map((c) => c.id), ['n']);
    expect(build().search(''), isEmpty);
  });
}
