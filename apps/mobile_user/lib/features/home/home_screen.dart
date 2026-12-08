import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/repository.dart';
import '../../widgets/brand_header.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(dealsRepositoryProvider);
    final campaign = repo.campaigns().first;
    final treats =
        campaign.couponIds.map(repo.coupon).toList(growable: false);
    final nearby = repo.coupons();

    return Scaffold(
      body: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(child: _Header()),
          _sectionTitle(campaign.title, onMore: () {}),
          SliverToBoxAdapter(
            child: SizedBox(
              height: 92,
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                scrollDirection: Axis.horizontal,
                itemCount: treats.length,
                separatorBuilder: (_, _) => const SizedBox(width: 10),
                itemBuilder: (_, i) => _TreatCard(coupon: treats[i]),
              ),
            ),
          ),
          _sectionTitle('Nearby Deals For You'),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
            sliver: SliverGrid.builder(
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: 0.85,
              ),
              itemCount: nearby.length,
              itemBuilder: (_, i) {
                final c = nearby[i];
                final store = repo.store(c.storeId);
                return InkWell(
                  onTap: () => context.push('/store/${store.id}'),
                  child: Card(
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(child: ImageBox(url: store.logoUrl)),
                        Padding(
                          padding: const EdgeInsets.all(8),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(store.name,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700)),
                              Text(c.title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                      fontSize: 12, color: AppColors.muted)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _sectionTitle(String t, {VoidCallback? onMore}) =>
      SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 18, 8, 8),
          child: Row(children: [
            Expanded(
              child: Text(t,
                  style: const TextStyle(
                      fontSize: 15, fontWeight: FontWeight.w600)),
            ),
            if (onMore != null)
              IconButton(
                onPressed: onMore,
                icon: const Icon(Icons.chevron_right, color: AppColors.red),
              ),
          ]),
        ),
      );
}

class _Header extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Container(
        padding: EdgeInsets.fromLTRB(
            16, MediaQuery.paddingOf(context).top + 12, 16, 16),
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [AppColors.redDark, AppColors.red, Color(0xFFF2643A)],
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Wordmark(size: 34),
            const SizedBox(height: 12),
            Row(children: const [
              Icon(Icons.place, color: Colors.white, size: 18),
              SizedBox(width: 4),
              Text('Coachella Valley, CA',
                  style: TextStyle(color: Colors.white)),
              Icon(Icons.keyboard_arrow_down, color: Colors.white),
              Spacer(),
              Icon(Icons.notifications, color: Colors.white),
            ]),
            const SizedBox(height: 12),
            const SearchBar(
              hintText: 'Search Places',
              leading: Icon(Icons.search),
              trailing: [Icon(Icons.mic_none)],
              elevation: WidgetStatePropertyAll(0),
            ),
          ],
        ),
      );
}

class _TreatCard extends StatelessWidget {
  const _TreatCard({required this.coupon});
  final Coupon coupon;

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: () => context.push('/deal/${coupon.id}'),
        child: Container(
          width: 210,
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            border: Border.all(color: Colors.black12),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                const CircleAvatar(
                  radius: 13,
                  backgroundColor: AppColors.red,
                  child: Icon(Icons.percent, color: Colors.white, size: 16),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(coupon.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                ),
              ]),
              const Text('Valid for New User only',
                  style: TextStyle(fontSize: 10, color: AppColors.muted)),
              const Spacer(),
              LinearProgressIndicator(
                value: coupon.quotaProgress,
                color: AppColors.red,
                backgroundColor: AppColors.redSoft,
              ),
              const SizedBox(height: 4),
              const Text('Running out fast',
                  style: TextStyle(fontSize: 10, color: AppColors.muted)),
            ],
          ),
        ),
      );
}
