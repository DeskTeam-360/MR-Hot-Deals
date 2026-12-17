import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../widgets/date_filter.dart';
import '../../core/links.dart';
import '../../core/theme.dart';
import '../../data/payments.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/red_header.dart';

class _Card {
  const _Card({required this.id, required this.brand, required this.last4, required this.expMonth, required this.expYear, required this.isDefault});
  final String id, brand, last4;
  final int expMonth, expYear;
  final bool isDefault;
}

class _Entry {
  const _Entry({required this.title, required this.when, required this.amount, required this.currency, required this.status, this.url});
  final String title;
  final DateTime when;
  final int amount;
  final String currency;
  final String status;
  final String? url;
}

Future<Map<String, dynamic>> _call(String name, [Map<String, dynamic>? data]) async =>
    Map<String, dynamic>.from((await FirebaseFunctions.instance.httpsCallable(name).call(data)).data as Map);

final _cardsProvider = FutureProvider.autoDispose<List<_Card>>((ref) async {
  if (ref.watch(authProvider).value == null) return const [];
  final res = await _call('listPaymentMethods');
  return [
    for (final c in (res['cards'] as List).cast<Map>())
      _Card(
        id: c['id'] as String,
        brand: c['brand'] as String,
        last4: c['last4'] as String,
        expMonth: (c['expMonth'] as num).toInt(),
        expYear: (c['expYear'] as num).toInt(),
        isDefault: c['isDefault'] == true,
      ),
  ];
});

final _invoicesProvider = FutureProvider.autoDispose<List<_Entry>>((ref) async {
  if (ref.watch(authProvider).value == null) return const [];
  final res = await _call('listInvoices');
  return [
    for (final i in (res['invoices'] as List).cast<Map>())
      _Entry(
        title: i['description'] as String? ?? 'Membership',
        when: DateTime.fromMillisecondsSinceEpoch((i['created'] as num).toInt()),
        amount: (i['amount'] as num).toInt(),
        currency: i['currency'] as String? ?? 'usd',
        status: i['status'] == 'paid' ? 'paid' : 'unpaid',
        url: i['url'] as String?,
      ),
  ];
});

class _HistoryFilter extends Notifier<DateFilter> {
  @override
  DateFilter build() => DateFilter.last(90);
  void set(DateFilter f) => state = f;
}

final _historyFilterProvider = NotifierProvider<_HistoryFilter, DateFilter>(_HistoryFilter.new);

/// Deal purchases from the orders collection (paid, refunded, failed), newest first.
final _ordersProvider = StreamProvider.autoDispose<List<Map<String, dynamic>>>((ref) {
  final uid = ref.watch(authProvider).value?.uid;
  if (uid == null) return Stream.value(const []);
  final f = ref.watch(_historyFilterProvider);
  var q = FirebaseFirestore.instance
      .collection('orders')
      .where('userId', isEqualTo: uid)
      .where('createdAt', isGreaterThanOrEqualTo: f.from);
  if (f.to != null) q = q.where('createdAt', isLessThan: f.to);
  return q
      .orderBy('createdAt', descending: true)
      .snapshots()
      .map((q) => [for (final d in q.docs) {...d.data(), 'id': d.id}]);
});

/// Saved cards and purchase history.
class PaymentsScreen extends ConsumerStatefulWidget {
  const PaymentsScreen({super.key});

  @override
  ConsumerState<PaymentsScreen> createState() => _PaymentsScreenState();
}

class _PaymentsScreenState extends ConsumerState<PaymentsScreen> {
  bool _busy = false;

  void _say(String m) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(m)));
  static String _money(int cents, String currency) => '${currency.toLowerCase() == 'usd' ? '\$' : '${currency.toUpperCase()} '}${(cents / 100).toStringAsFixed(2)}';
  static String _date(DateTime d) {
    const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '${m[d.month - 1]} ${d.day}, ${d.year}';
  }

  Future<void> _run(Future<void> Function() job) async {
    setState(() => _busy = true);
    try {
      await job();
    } on FirebaseFunctionsException catch (e) {
      _say(e.message ?? 'Something went wrong. Please try again.');
    } on PaymentFailed catch (e) {
      _say(e.message);
    } catch (_) {
      _say('Something went wrong. Please try again.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _addCard() => _run(() async {
        if (!Payments.available) {
          _say('Cards can be added in the mobile app.');
          return;
        }
        if (await Payments.addCard()) {
          ref.invalidate(_cardsProvider);
          _say('Card saved.');
        }
      });

  Future<void> _remove(_Card c) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Remove this card?'),
        content: Text('${_brand(c.brand)} ending in ${c.last4} will be removed from your account.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Remove')),
        ],
      ),
    );
    if (ok != true) return;
    await _run(() async {
      await _call('removePaymentMethod', {'id': c.id});
      ref.invalidate(_cardsProvider);
    });
  }

  Future<void> _makeDefault(_Card c) => _run(() async {
        await _call('setDefaultPaymentMethod', {'id': c.id});
        ref.invalidate(_cardsProvider);
      });

  static String _brand(String b) => switch (b) {
        'visa' => 'Visa',
        'mastercard' => 'Mastercard',
        'amex' => 'American Express',
        'discover' => 'Discover',
        'diners' => 'Diners Club',
        'jcb' => 'JCB',
        'unionpay' => 'UnionPay',
        _ => 'Card',
      };

  Widget _heading(String t) => Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text(t, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.muted, letterSpacing: 0.6)),
      );

  Widget _cards() {
    final cards = ref.watch(_cardsProvider);
    return cards.when(
      loading: () => const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator())),
      error: (_, _) => const Padding(padding: EdgeInsets.all(12), child: Text('Could not load your cards.', style: TextStyle(color: AppColors.muted))),
      data: (list) => Column(children: [
        if (list.isEmpty)
          const Card(margin: EdgeInsets.zero, child: Padding(padding: EdgeInsets.all(16), child: Text('No saved cards yet.', style: TextStyle(color: AppColors.muted)))),
        for (final c in list)
          Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              leading: const Icon(Icons.credit_card, color: AppColors.red),
              title: Row(children: [
                Flexible(child: Text('${_brand(c.brand)} •••• ${c.last4}', style: const TextStyle(fontWeight: FontWeight.w700))),
                if (c.isDefault) ...[const SizedBox(width: 8), const Pill('DEFAULT')],
              ]),
              subtitle: Text('Expires ${c.expMonth.toString().padLeft(2, '0')}/${(c.expYear % 100).toString().padLeft(2, '0')}'),
              trailing: PopupMenuButton<String>(
                enabled: !_busy,
                onSelected: (v) => v == 'default' ? _makeDefault(c) : _remove(c),
                itemBuilder: (_) => [
                  if (!c.isDefault) const PopupMenuItem(value: 'default', child: Text('Make default')),
                  const PopupMenuItem(value: 'remove', child: Text('Remove')),
                ],
              ),
            ),
          ),
        const SizedBox(height: 4),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(onPressed: _busy ? null : _addCard, icon: const Icon(Icons.add), label: const Text('Add a card')),
        ),
      ]),
    );
  }

  Widget _history() {
    final orders = ref.watch(_ordersProvider);
    final invoices = ref.watch(_invoicesProvider);
    final entries = <_Entry>[
      for (final o in orders.value ?? const <Map<String, dynamic>>[])
        if (o['status'] != 'pending')
          _Entry(
            title: ref.watch(couponDocProvider(o['couponId'] as String? ?? '')).value?.title ?? 'Deal',
            when: ((o['paidAt'] ?? o['createdAt']) is Timestamp ? ((o['paidAt'] ?? o['createdAt']) as Timestamp).toDate() : DateTime.now()),
            amount: (o['amount'] as num?)?.toInt() ?? 0,
            currency: o['currency'] as String? ?? 'usd',
            status: o['status'] as String? ?? 'paid',
          ),
      for (final i in invoices.value ?? const <_Entry>[])
        if (ref.watch(_historyFilterProvider).contains(i.when)) i,
    ]..sort((a, b) => b.when.compareTo(a.when));
    if (orders.isLoading && entries.isEmpty) {
      return const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()));
    }
    if (entries.isEmpty) {
      return const Card(margin: EdgeInsets.zero, child: Padding(padding: EdgeInsets.all(16), child: Text('No purchases in these dates.', style: TextStyle(color: AppColors.muted))));
    }
    return Column(children: [
      for (final e in entries)
        Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            onTap: e.url == null ? null : () => openLink(context, e.url!),
            title: Text(e.title, style: const TextStyle(fontWeight: FontWeight.w700)),
            subtitle: Text('${_date(e.when)} · ${switch (e.status) { 'paid' => 'Paid', 'refunded' => 'Refunded', 'failed' => 'Failed', _ => 'Unpaid' }}${e.url != null ? ' · Receipt' : ''}'),
            trailing: Text(_money(e.amount, e.currency),
                style: TextStyle(fontWeight: FontWeight.w800, decoration: e.status == 'refunded' ? TextDecoration.lineThrough : null, color: e.status == 'failed' ? AppColors.muted : AppColors.ink)),
          ),
        ),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final signedIn = ref.watch(authProvider).value != null;
    return Scaffold(
      body: Column(children: [
        const RedHeader(title: 'Payments', back: true),
        Expanded(
          child: !signedIn
              ? EmptyState('Sign in to see your payments.', action: FilledButton(onPressed: () => context.push('/login'), child: const Text('Sign in')))
              : ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 32), children: [
                  _heading('SAVED CARDS'),
                  _cards(),
                  _heading('PURCHASE HISTORY'),
                  DateFilterBar(value: ref.watch(_historyFilterProvider), onChanged: ref.read(_historyFilterProvider.notifier).set),
                  const SizedBox(height: 8),
                  _history(),
                ]),
        ),
      ]),
    );
  }
}
