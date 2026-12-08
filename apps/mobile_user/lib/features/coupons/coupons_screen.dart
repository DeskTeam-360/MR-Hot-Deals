import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/repository.dart';
import '../../widgets/brand_header.dart';

/// The user's wallet: claimed / purchased coupons.
class CouponsScreen extends ConsumerWidget {
  const CouponsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(dealsRepositoryProvider);
    final wallet = repo.wallet();
    return Scaffold(
      appBar: const BrandBar(showBack: false),
      body: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: wallet.length,
        itemBuilder: (_, i) {
          final w = wallet[i];
          final c = repo.coupon(w.couponId);
          final store = repo.store(w.storeId);
          final active = w.status == UserCouponStatus.active;
          return Card(
            child: ListTile(
              title: Text(c.title,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text(store.name),
              trailing: active
                  ? const Chip2('Active')
                  : Text(w.status.name,
                      style: const TextStyle(color: AppColors.muted)),
              onTap: () => context.push('/deal/${c.id}'),
            ),
          );
        },
      ),
    );
  }
}
