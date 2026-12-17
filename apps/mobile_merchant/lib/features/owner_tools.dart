import 'dart:math';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../core/theme.dart';
import '../widgets/red_header.dart';

// Owner-only screens. The server refuses staff accounts for all of them.

/// Made-up figures for looking at the screens before there is real data. Lives in
/// memory only (nothing is written anywhere) and can be switched on in debug builds only.
final sampleData = ValueNotifier<Map<String, dynamic>?>(null);

void setSampleData(bool on) {
  if (!on) {
    sampleData.value = null;
    return;
  }
  final r = Random();
  Map<String, dynamic> deal(String title) {
    final views = 120 + r.nextInt(600);
    final claimed = views ~/ (3 + r.nextInt(3));
    final bought = views ~/ (8 + r.nextInt(6));
    return {'title': title, 'views': views, 'visitors': views * (45 + r.nextInt(30)) ~/ 100, 'claimed': claimed, 'bought': bought, 'redeemed': (claimed + bought) * (50 + r.nextInt(35)) ~/ 100};
  }

  final now = DateTime.now();
  const names = ['Emma Johnson', 'Liam Carter', 'Olivia Martinez', 'Noah Williams', 'Ava Thompson', 'Lucas Brown', 'Mia Garcia', 'Ethan Davis'];
  const plans = ['Silver', 'Gold', 'VIP'];
  const titles = ['\$5 Pancake Combo', 'Free coffee with breakfast', '2-for-1 lunch special'];
  sampleData.value = {
    'storeViews': 800 + r.nextInt(900),
    'storeVisitors': 300 + r.nextInt(400),
    'trend': [
      for (var i = 13; i >= 0; i--)
        {
          'day': DateTime(now.year, now.month, now.day - i).toIso8601String().substring(0, 10),
          'views': 40 + r.nextInt(120),
          'storeViews': 20 + r.nextInt(80),
          'redeemed': 4 + r.nextInt(28),
        },
    ],
    'members': [
      for (final (i, name) in names.indexed)
        {
          'name': name,
          'planName': plans[r.nextInt(3)],
          'status': i == 6 ? 'past_due' : 'active',
          'cancelAtPeriodEnd': i == 4,
          'currentPeriodEnd': now.add(Duration(days: 3 + r.nextInt(27))).millisecondsSinceEpoch,
        },
    ],
    'history': [
      for (var i = 0; i < 18; i++)
        {
          'title': titles[r.nextInt(3)],
          'at': DateTime(now.year, now.month, now.day - i ~/ 4, 17 - (i % 4) * 2, r.nextInt(60)),
          'mine': r.nextBool(),
        },
    ],
    'deals': [deal('\$5 Pancake Combo'), deal('Free coffee with breakfast'), deal('2-for-1 lunch special')],
    'today': {'\$5 Pancake Combo': 6 + r.nextInt(12), 'Free coffee with breakfast': 3 + r.nextInt(8), '2-for-1 lunch special': 1 + r.nextInt(5)},
    'report': {
      'active': 24 + r.nextInt(60),
      'endingSoon': 1 + r.nextInt(6),
      'paymentFailed': r.nextInt(4),
      'months': [
        for (var i = 0; i < 6; i++)
          {
            'month': DateTime(now.year, now.month - i).toIso8601String().substring(0, 7),
            'joined': 4 + r.nextInt(18),
            'cancelled': r.nextInt(6),
            'revenue': 15000 + r.nextInt(60000),
          },
      ],
    },
  };
}

Future<dynamic> _call(String name, [Object? data]) async =>
    (await FirebaseFunctions.instance.httpsCallable(name).call(data)).data;

void _say(BuildContext context, String text) =>
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));

String _reason(Object e) =>
    e is FirebaseFunctionsException ? (e.message ?? e.code) : 'Something went wrong. Please try again.';

/// What a figures screen shows instead of numbers. "not-found" is not a failure to the owner.
Widget _noFigures(Object? error, String empty) {
  final failed = error != null && !(error is FirebaseFunctionsException && error.code == 'not-found');
  return Center(
    child: Padding(
      padding: const EdgeInsets.all(32),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        Icon(failed ? Icons.cloud_off_outlined : Icons.bar_chart, size: 56, color: Colors.black26),
        const SizedBox(height: 12),
        Text(failed ? 'Could not load this right now. Please try again later.' : empty,
            textAlign: TextAlign.center, style: const TextStyle(color: Colors.black54)),
      ]),
    ),
  );
}

/// Soft rounded field, matching the cards around it.
InputDecoration _field(String label, {String? hint, String? prefix, Color fill = Colors.white}) {
  OutlineInputBorder border(Color color, [double width = 1]) =>
      OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: color, width: width));
  return InputDecoration(
    labelText: label,
    hintText: hint,
    prefixText: prefix,
    alignLabelWithHint: true,
    filled: true,
    fillColor: fill,
    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
    enabledBorder: border(Colors.black12),
    border: border(Colors.black12),
    focusedBorder: border(AppColors.red, 1.6),
    floatingLabelStyle: const TextStyle(color: AppColors.red, fontWeight: FontWeight.w600),
  );
}

const _inCard = Color(0xFFFAF6F2);

String _money(num cents) => '\$${(cents / 100).toStringAsFixed(2)}';

/// Push + in-app message to the business's own members. Non-members are reached by the platform only.
class SendMessageScreen extends StatefulWidget {
  const SendMessageScreen({super.key});

  @override
  State<SendMessageScreen> createState() => _SendMessageScreenState();
}

class _SendMessageScreenState extends State<SendMessageScreen> {
  final _title = TextEditingController();
  final _body = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_title.text.trim().isEmpty || _body.text.trim().isEmpty) {
      _say(context, 'Write a title and a message first.');
      return;
    }
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Send this message?'),
        content: const Text('It goes to your members right away and cannot be unsent.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Send')),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _busy = true);
    try {
      final res = await _call('sendStoreMessage', {'title': _title.text, 'body': _body.text}) as Map;
      if (!mounted) return;
      final n = res['recipients'];
      _say(context, 'Sent to $n ${n == 1 ? 'member' : 'members'}.');
      Navigator.of(context).pop();
    } catch (e) {
      if (mounted) _say(context, _reason(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const RedHeader(title: 'Send notification', back: true),
          Expanded(
            child: ListView(padding: const EdgeInsets.all(16), children: [
              const Text('This goes to everyone with an active membership at your business.', style: TextStyle(color: Colors.black54)),
              const SizedBox(height: 16),
              TextField(controller: _title, maxLength: 60, decoration: _field('Title', hint: 'Happy hour today')),
              const SizedBox(height: 8),
              TextField(controller: _body, maxLength: 240, maxLines: 4, decoration: _field('Message', hint: 'Tell your members what is new')),
              const SizedBox(height: 8),
              const Text('Up to 2 messages a day. Customers who turned off deal alerts will not get it.', style: TextStyle(color: Colors.black54, fontSize: 12)),
              const SizedBox(height: 16),
              FilledButton(onPressed: _busy ? null : _send, child: Text(_busy ? 'Sending...' : 'Send')),
            ]),
          ),
        ]),
      );
}

class _PlanDraft {
  _PlanDraft([Map? p])
      : id = p?['id'] as String?,
        name = TextEditingController(text: p?['name'] as String? ?? ''),
        price = TextEditingController(text: p == null ? '' : ((p['cents'] as num) / 100).toStringAsFixed(2)),
        perks = TextEditingController(text: p?['perks'] as String? ?? ''),
        interval = p?['interval'] == 'year' ? 'year' : 'month';
  final String? id;
  final TextEditingController name, price, perks;
  String interval;

  void dispose() {
    name.dispose();
    price.dispose();
    perks.dispose();
  }
}

/// Create and edit the business's membership plans (up to three).
class PlansScreen extends StatefulWidget {
  const PlansScreen({super.key, required this.storeId});
  final String storeId;

  @override
  State<PlansScreen> createState() => _PlansScreenState();
}

class _PlansScreenState extends State<PlansScreen> {
  List<_PlanDraft>? _plans;
  bool _allowed = false;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final d = (await FirebaseFirestore.instance.collection(Col.stores).doc(widget.storeId).get()).data();
      if (!mounted) return;
      setState(() {
        _allowed = d?['plansAllowed'] == true;
        _plans = [for (final p in (d?['plans'] as List? ?? const [])) _PlanDraft(p as Map)];
      });
    } catch (_) {
      if (mounted) setState(() => _error = 'Could not load the plans.');
    }
  }

  @override
  void dispose() {
    for (final p in _plans ?? const <_PlanDraft>[]) {
      p.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final plans = <Map<String, Object?>>[];
    for (final p in _plans!) {
      final price = double.tryParse(p.price.text.trim().replaceAll(',', '.'));
      if (p.name.text.trim().isEmpty || price == null) {
        _say(context, 'Each plan needs a name and a price.');
        return;
      }
      plans.add({'id': p.id, 'name': p.name.text, 'cents': (price * 100).round(), 'interval': p.interval, 'perks': p.perks.text});
    }
    setState(() => _busy = true);
    try {
      final res = await _call('saveStorePlans', {'plans': plans}) as Map;
      if (!mounted) return;
      // Keep the ids the server gave to new plans, so a second save does not duplicate them.
      final old = _plans!;
      setState(() => _plans = [for (final p in res['plans'] as List) _PlanDraft(p as Map)]);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        for (final p in old) {
          p.dispose();
        }
      });
      _say(context, 'Plans saved.');
    } catch (e) {
      if (mounted) _say(context, _reason(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _remove(_PlanDraft p) {
    setState(() => _plans!.remove(p));
    WidgetsBinding.instance.addPostFrameCallback((_) => p.dispose());
  }

  Widget _card(int i, _PlanDraft p) => Card(
        key: ObjectKey(p),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(children: [
            Row(children: [
              Expanded(child: Text('Plan ${i + 1}', style: const TextStyle(fontWeight: FontWeight.w800))),
              IconButton(tooltip: 'Remove plan', icon: const Icon(Icons.delete_outline), onPressed: _busy ? null : () => _remove(p)),
            ]),
            TextField(controller: p.name, maxLength: 40, decoration: _field('Name', hint: 'VIP', fill: _inCard)),
            Row(children: [
              Expanded(child: TextField(controller: p.price, keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: _field('Price', prefix: '\$ ', fill: _inCard))),
              const SizedBox(width: 12),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                decoration: BoxDecoration(color: _inCard, borderRadius: BorderRadius.circular(16), border: Border.all(color: Colors.black12)),
                child: DropdownButton<String>(
                underline: const SizedBox.shrink(),
                borderRadius: BorderRadius.circular(16),
                value: p.interval,
                items: const [
                  DropdownMenuItem(value: 'month', child: Text('per month')),
                  DropdownMenuItem(value: 'year', child: Text('per year')),
                ],
                onChanged: (v) => setState(() => p.interval = v!),
              )),
            ]),
            const SizedBox(height: 12),
            TextField(controller: p.perks, maxLength: 600, minLines: 3, maxLines: 6, decoration: _field('What members get', hint: 'One benefit per line', fill: _inCard)),
          ]),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final plans = _plans;
    return Scaffold(
      body: Column(children: [
        const RedHeader(title: 'Membership plans', back: true),
        Expanded(
          child: _error != null
              ? Center(child: Text(_error!))
              : plans == null
                  ? const Center(child: CircularProgressIndicator())
                  : !_allowed
                      ? const Center(child: Padding(padding: EdgeInsets.all(24), child: Text('Memberships are not enabled for your business. Contact Mr. Hot Deals to turn them on.', textAlign: TextAlign.center)))
                      : ListView(padding: const EdgeInsets.all(16), children: [
                          for (final (i, p) in plans.indexed) _card(i, p),
                          const Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('A new price applies to new members only.', style: TextStyle(color: Colors.black54, fontSize: 12))),
                          if (plans.length < 3)
                            OutlinedButton.icon(onPressed: _busy ? null : () => setState(() => plans.add(_PlanDraft())), icon: const Icon(Icons.add), label: const Text('Add plan')),
                          const SizedBox(height: 8),
                          FilledButton(onPressed: _busy ? null : _save, child: Text(_busy ? 'Saving...' : 'Save plans')),
                        ]),
        ),
      ]),
    );
  }
}

/// Daily bars for the last two weeks, switchable between views and redemptions.
class _TrendCard extends StatefulWidget {
  const _TrendCard(this.days);
  final List<Map> days;

  @override
  State<_TrendCard> createState() => _TrendCardState();
}

class _TrendCardState extends State<_TrendCard> {
  String _key = 'redeemed';
  static const _series = [('redeemed', 'Redeemed', 'redeemed'), ('views', 'Deal views', 'deal views'), ('storeViews', 'Store views', 'store views')];
  int? _picked;

  static String _label(String day) =>
      '${_MembershipReportScreenState._names[int.parse(day.substring(5, 7)) - 1]} ${int.parse(day.substring(8))}';

  @override
  Widget build(BuildContext context) {
    final days = widget.days;
    final values = [for (final d in days) ((d[_key] ?? 0) as num).toInt()];
    final top = values.fold<int>(1, max);
    final what = _series.firstWhere((s) => s.$1 == _key).$3;
    final i = _picked;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Trend', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          const SizedBox(height: 6),
          Wrap(spacing: 6, children: [
            for (final (key, label, _) in _series)
              ChoiceChip(
                  label: Text(label),
                  showCheckmark: false,
                  selected: _key == key,
                  selectedColor: AppColors.red,
                  backgroundColor: _inCard,
                  side: BorderSide.none,
                  shape: const StadiumBorder(),
                  labelStyle: TextStyle(color: _key == key ? Colors.white : Colors.black87, fontWeight: FontWeight.w600),
                  onSelected: (_) => setState(() => _key = key),
              ),
          ]),
          Text(
            i == null ? '${values.fold<int>(0, (a, b) => a + b)} $what in the last 14 days' : '${_label(days[i]['day'] as String)}: ${values[i]} $what',
            style: const TextStyle(fontSize: 12, color: Colors.black54),
          ),
          const SizedBox(height: 12),
          SizedBox(
            height: 120,
            child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              for (final (n, v) in values.indexed)
                Expanded(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => setState(() => _picked = _picked == n ? null : n),
                    child: Align(
                      alignment: Alignment.bottomCenter,
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 250),
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        height: 4 + 116 * v / top,
                        decoration: BoxDecoration(
                          color: v == 0 ? Colors.black12 : AppColors.red.withValues(alpha: i == null || i == n ? 1 : 0.35),
                          borderRadius: BorderRadius.circular(6),
                        ),
                      ),
                    ),
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 6),
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            for (final d in [days.first, days.last])
              Text(_label(d['day'] as String), style: const TextStyle(fontSize: 11, color: Colors.black45)),
          ]),
        ]),
      ),
    );
  }
}

/// Views, claims, purchases and redemptions for each deal.
class DealStatsScreen extends StatefulWidget {
  const DealStatsScreen({super.key});

  @override
  State<DealStatsScreen> createState() => _DealStatsScreenState();
}

class _DealStatsScreenState extends State<DealStatsScreen> {
  late final _stats = sampleData.value != null ? Future<dynamic>.value(sampleData.value) : _call('dealStats');

  Widget _figure(String label, Object? value) => Expanded(
        child: Column(children: [
          Text('${value ?? 0}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
          Text(label, style: const TextStyle(fontSize: 12, color: Colors.black54)),
        ]),
      );

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const RedHeader(title: 'Deal statistics', back: true),
          Expanded(
            child: FutureBuilder(
              future: _stats,
              builder: (context, snap) {
                if (snap.hasError) return _noFigures(snap.error, 'No statistics yet. They will appear here once customers view or redeem your deals.');
                if (!snap.hasData) return const Center(child: CircularProgressIndicator());
                final deals = ((snap.data as Map)['deals'] as List).cast<Map>();
                if (deals.isEmpty) return _noFigures(null, 'No statistics yet. They will appear here once customers view or redeem your deals.');
                return ListView(padding: const EdgeInsets.all(16), children: [
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      child: Row(children: [
                        _figure('Store views', (snap.data as Map)['storeViews']),
                        _figure('Different people', (snap.data as Map)['storeVisitors']),
                      ]),
                    ),
                  ),
                  const SizedBox(height: 8),
                  if ((snap.data as Map)['trend'] case final List days when days.isNotEmpty) ...[
                    _TrendCard(days.cast<Map>()),
                    const SizedBox(height: 8),
                  ],
                  for (final d in deals)
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text('${d['title']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                          const SizedBox(height: 12),
                          Row(children: [
                            _figure('Views', d['views']),
                            _figure('People', d['visitors']),
                            _figure('Claimed', d['claimed']),
                            _figure('Bought', d['bought']),
                            _figure('Redeemed', d['redeemed']),
                          ]),
                        ]),
                      ),
                    ),
                  const Padding(padding: EdgeInsets.only(top: 8), child: Text('A customer counts once per day in views, and once in total in people. Counting starts from this update.', style: TextStyle(color: Colors.black54, fontSize: 12))),
                ]);
              },
            ),
          ),
        ]),
      );
}

/// Members now, and sign-ups, cancellations and income for the last six months.
class MembershipReportScreen extends StatefulWidget {
  const MembershipReportScreen({super.key});

  @override
  State<MembershipReportScreen> createState() => _MembershipReportScreenState();
}

class _MembershipReportScreenState extends State<MembershipReportScreen> {
  late final _report = sampleData.value != null ? Future<dynamic>.value(sampleData.value!['report']) : _call('membershipReport');

  static const _names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  Widget _now(String label, Object? value) => Expanded(
        child: Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 6),
            child: Column(children: [
              Text('${value ?? 0}', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
              Text(label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 12, color: Colors.black54)),
            ]),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const RedHeader(title: 'Membership report', back: true),
          Expanded(
            child: FutureBuilder(
              future: _report,
              builder: (context, snap) {
                if (snap.hasError) return _noFigures(snap.error, 'No membership data yet. It will appear here once customers join.');
                if (!snap.hasData) return const Center(child: CircularProgressIndicator());
                final r = snap.data as Map;
                return ListView(padding: const EdgeInsets.all(16), children: [
                  Row(children: [
                    _now('Active', r['active']),
                    _now('Ending soon', r['endingSoon']),
                    _now('Payment failed', r['paymentFailed']),
                  ]),
                  const SizedBox(height: 16),
                  const Text('Last 6 months', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 8),
                  for (final m in (r['months'] as List).cast<Map>())
                    Card(
                      child: ListTile(
                        title: Text('${_names[int.parse((m['month'] as String).substring(5)) - 1]} ${(m['month'] as String).substring(0, 4)}', style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text('${m['joined']} joined \u00b7 ${m['cancelled']} cancelled'),
                        trailing: Text(_money(m['revenue'] as num), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      ),
                    ),
                  const Padding(padding: EdgeInsets.only(top: 8), child: Text('Income is your share after the platform fee. Joins and cancellations are counted from this update on.', style: TextStyle(color: Colors.black54, fontSize: 12))),
                ]);
              },
            ),
          ),
        ]),
      );
}
