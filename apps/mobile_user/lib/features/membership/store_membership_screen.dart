import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/membership.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/red_header.dart';

/// One store membership: what it includes, when it renews, and cancelling it.
class StoreMembershipScreen extends ConsumerStatefulWidget {
  const StoreMembershipScreen({super.key, required this.storeId});
  final String storeId;

  @override
  ConsumerState<StoreMembershipScreen> createState() => _StoreMembershipScreenState();
}

class _StoreMembershipScreenState extends ConsumerState<StoreMembershipScreen> {
  bool _busy = false;

  Future<void> _setCancel(bool cancel) async {
    if (cancel) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Cancel membership?'),
          content: const Text('You keep your benefits until the end of the paid period and will not be charged again.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep it')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Cancel membership')),
          ],
        ),
      );
      if (ok != true) return;
    }
    if (!mounted) return;
    setState(() => _busy = true);
    try {
      await FirebaseFunctions.instance
          .httpsCallable(cancel ? 'cancelStoreSubscription' : 'resumeStoreSubscription')
          .call({'storeId': widget.storeId});
    } catch (e) {
      final message = e is FirebaseFunctionsException ? e.message : null;
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message ?? 'Something went wrong. Please try again.')));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final sub = liveStoreSubs(ref.watch(userDocProvider).value)[widget.storeId];
    final store = (ref.watch(storesProvider).value ?? const <Store>[]).where((s) => s.id == widget.storeId).firstOrNull;
    final plan = store?.plans.where((p) => p['id'] == sub?['planId']).firstOrNull;
    final benefits = '${plan?['perks'] ?? ''}'.split('\n').map((l) => l.trim()).where((l) => l.isNotEmpty).toList();

    Widget body;
    if (sub == null) {
      body = const EmptyState('You are not a member of this business.');
    } else {
      final m = Membership.fromUser({'subscription': sub});
      final end = m.periodEnd;
      final date = end == null ? '' : '${end.month}/${end.day}/${end.year}';
      final cents = sub['amount'] as num?;
      body = ListView(padding: const EdgeInsets.all(16), children: [
        Text(store?.name ?? 'Business', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        Text('${sub['planName'] ?? 'Member'} plan', style: const TextStyle(fontWeight: FontWeight.w700)),
        if (cents != null)
          Text('\$${(cents / 100).toStringAsFixed(2)} per ${sub['interval'] == 'year' ? 'year' : 'month'}', style: const TextStyle(color: AppColors.muted)),
        const SizedBox(height: 10),
        Text(
          m.status == 'past_due'
              ? 'Your last payment did not go through.'
              : m.cancelAtPeriodEnd
                  ? 'Cancelled. Benefits end $date.'
                  : 'Active. Renews $date.',
          style: TextStyle(color: m.status == 'past_due' ? AppColors.red : const Color(0xFF1F7A45), fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 20),
        const Text('What you get', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
        const SizedBox(height: 8),
        if (benefits.isEmpty) const Text('The business has not described this plan yet.', style: TextStyle(color: AppColors.muted)),
        for (final line in benefits)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Icon(Icons.check_circle, size: 20, color: Color(0xFF1F7A45)),
              const SizedBox(width: 8),
              Expanded(child: Text(line)),
            ]),
          ),
        const SizedBox(height: 16),
        OutlinedButton(onPressed: () => context.push('/store/${widget.storeId}'), child: const Text('View the business')),
        const SizedBox(height: 8),
        m.cancelAtPeriodEnd
            ? FilledButton(onPressed: _busy ? null : () => _setCancel(false), child: const Text('Keep my membership'))
            : TextButton(onPressed: _busy ? null : () => _setCancel(true), child: const Text('Cancel membership', style: TextStyle(color: AppColors.red))),
      ]);
    }

    return Scaffold(body: Column(children: [const RedHeader(title: 'Membership', back: true), Expanded(child: body)]));
  }
}
