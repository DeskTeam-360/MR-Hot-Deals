import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../features/auth/login_screen.dart';
import '../features/categories/categories_screen.dart';
import '../features/coupons/coupons_screen.dart';
import '../features/coupons/redeem_qr_screen.dart';
import '../features/deal/deal_detail_screen.dart';
import '../features/deal/store_detail_screen.dart';
import '../features/home/home_screen.dart';
import '../features/maps/maps_screen.dart';
import '../features/profile/profile_screen.dart';
import '../features/search/search_screen.dart';

final appRouter = GoRouter(
  initialLocation: '/home',
  routes: [
    StatefulShellRoute.indexedStack(
      builder: (context, state, shell) => _Shell(shell: shell),
      branches: [
        _branch('/home', const HomeScreen()),
        _branch('/maps', const MapsScreen()),
        _branch('/categories', const CategoriesScreen()),
        _branch('/coupons', const CouponsScreen()),
        _branch('/profile', const ProfileScreen()),
      ],
    ),
    GoRoute(path: '/login', builder: (_, _) => const LoginScreen()),
    GoRoute(path: '/search', builder: (_, _) => const SearchScreen()),
    GoRoute(path: '/saved', builder: (_, _) => const SavedDealsScreen()),
    GoRoute(
      path: '/category/:id',
      builder: (_, s) => CategoryDealsScreen(categoryId: s.pathParameters['id']!),
    ),
    GoRoute(
      path: '/store/:id',
      builder: (_, s) => StoreDetailScreen(storeId: s.pathParameters['id']!),
    ),
    GoRoute(
      path: '/deal/:id',
      builder: (_, s) => DealDetailScreen(couponId: s.pathParameters['id']!),
    ),
    GoRoute(
      path: '/redeem/:userCouponId',
      builder: (_, s) =>
          RedeemQrScreen(userCouponId: s.pathParameters['userCouponId']!),
    ),
  ],
);

StatefulShellBranch _branch(String path, Widget screen) => StatefulShellBranch(
      routes: [GoRoute(path: path, builder: (_, _) => screen)],
    );

class _Shell extends StatelessWidget {
  const _Shell({required this.shell});
  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: shell,
        bottomNavigationBar: NavigationBar(
          selectedIndex: shell.currentIndex,
          onDestinationSelected: (i) =>
              shell.goBranch(i, initialLocation: i == shell.currentIndex),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Home'),
            NavigationDestination(icon: Icon(Icons.place_outlined), label: 'Maps'),
            NavigationDestination(icon: Icon(Icons.grid_view), label: 'Categories'),
            NavigationDestination(icon: Icon(Icons.local_offer_outlined), label: 'Coupons'),
            NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
          ],
        ),
      );
}
