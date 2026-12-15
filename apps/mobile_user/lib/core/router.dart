import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../features/membership/membership_screen.dart';
import '../features/membership/my_memberships_screen.dart';
import '../features/membership/store_membership_screen.dart';
import '../features/payments/payments_screen.dart';
import '../features/auth/login_screen.dart';
import '../data/deal_filter.dart';
import '../data/search_scope.dart';
import '../features/categories/categories_screen.dart';
import '../features/categories/category_deals_screen.dart';
import '../features/coupons/coupons_screen.dart';
import '../features/coupons/redeem_qr_screen.dart';
import '../features/deal/deal_detail_screen.dart';
import '../features/deal/store_detail_screen.dart';
import '../features/home/home_screen.dart';
import '../features/maps/maps_screen.dart';
import '../features/notifications/notifications_screen.dart';
import '../features/promo/promo_screen.dart';
import '../features/near/near_screen.dart';
import '../features/profile/account_deleted_screen.dart';
import '../features/profile/profile_screen.dart';
import '../features/search/search_screen.dart';

final appRouter = GoRouter(
  initialLocation: '/home',
  routes: [
    StatefulShellRoute.indexedStack(
      builder: (context, state, shell) => _Shell(shell: shell),
      branches: [
        // A category page is part of the Home tab, so the bottom bar stays.
        StatefulShellBranch(routes: [
          GoRoute(path: '/home', builder: (_, _) => const HomeScreen()),
          GoRoute(
            path: '/category/:id',
            builder: (_, s) => CategoryDealsScreen(categoryId: s.pathParameters['id']!),
          ),
        ]),
        _branch('/near', const NearScreen()),
        _branch('/maps', const MapsScreen()),
        _branch('/coupons', const CouponsScreen()),
        _branch('/profile', const ProfileScreen()),
      ],
    ),
    GoRoute(path: '/categories', builder: (_, _) => const CategoriesScreen()),
    GoRoute(path: '/login', builder: (_, _) => const LoginScreen()),
    GoRoute(path: '/search', builder: (_, s) => SearchScreen(scope: s.extra as SearchScope? ?? const SearchScope())),
    GoRoute(path: '/saved', builder: (_, _) => const SavedDealsScreen()),
    GoRoute(path: '/membership', builder: (_, _) => const MembershipScreen()),
    GoRoute(path: '/memberships', builder: (_, _) => const MyMembershipsScreen()),
    GoRoute(path: '/memberships/:storeId', builder: (_, s) => StoreMembershipScreen(storeId: s.pathParameters['storeId']!)),
    GoRoute(path: '/payments', builder: (_, _) => const PaymentsScreen()),
    GoRoute(path: '/deals', builder: (_, s) => CategoryDealsScreen(initialFilter: s.extra as DealFilter?)),
    GoRoute(path: '/profile/edit', builder: (_, _) => const EditProfileScreen()),
    GoRoute(path: '/promo/:id', builder: (_, s) => PromoScreen(campaignId: s.pathParameters['id']!)),
    GoRoute(path: '/account-deleted', builder: (_, _) => const AccountDeletedScreen()),
    GoRoute(path: '/notifications', builder: (_, _) => const NotificationsScreen()),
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

/// Brand "M" map pin used for the Map tab (dimmed when not selected).
class _PinIcon extends StatelessWidget {
  const _PinIcon({required this.selected});
  final bool selected;

  @override
  Widget build(BuildContext context) => Image.asset(
        'assets/brand/pin.png',
        height: 26,
        opacity: AlwaysStoppedAnimation(selected ? 1 : 0.5),
      );
}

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
            NavigationDestination(icon: Icon(Icons.grid_view_rounded), label: 'Categories'),
            NavigationDestination(icon: Icon(Icons.near_me_outlined), selectedIcon: Icon(Icons.near_me), label: 'Near Me'),
            NavigationDestination(icon: _PinIcon(selected: false), selectedIcon: _PinIcon(selected: true), label: 'Map'),
            NavigationDestination(icon: Icon(Icons.confirmation_number_outlined), selectedIcon: Icon(Icons.confirmation_number), label: 'My Deals'),
            NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Profile'),
          ],
        ),
      );
}
