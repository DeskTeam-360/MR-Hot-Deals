import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';

import '../widgets/red_header.dart';
import 'owner_tools.dart';

/// Owner only: customers who currently have a membership with this business.
class MembersScreen extends StatefulWidget {
  const MembersScreen({super.key});

  @override
  State<MembersScreen> createState() => _MembersScreenState();
}

class _MembersScreenState extends State<MembersScreen> {
  late final Future<Object?> _members = sampleData.value != null
      ? Future.value({'members': sampleData.value!['members']})
      : FirebaseFunctions.instance.httpsCallable('listStoreMembers').call().then((r) => r.data);

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const RedHeader(title: 'Members', back: true),
          Expanded(
            child: FutureBuilder(
              future: _members,
              builder: (context, snap) {
                if (snap.hasError) return const Center(child: Text('Could not load the members.'));
                if (!snap.hasData) return const Center(child: CircularProgressIndicator());
                final list = (snap.data as Map)['members'] as List;
                if (list.isEmpty) return const Center(child: Text('No members yet.'));
                return ListView(padding: const EdgeInsets.all(16), children: [
                  for (final m in list.cast<Map>())
                    Card(
                      child: ListTile(
                        leading: const Icon(Icons.workspace_premium, color: Color(0xFF1F7A45)),
                        title: Text(m['name'] as String? ?? 'Customer', style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text([
                          m['planName'] as String? ?? 'Member',
                          if (m['status'] == 'past_due') 'payment failed' else if (m['cancelAtPeriodEnd'] == true) 'ends soon',
                          if (m['currentPeriodEnd'] case final num end)
                            'until ${MaterialLocalizations.of(context).formatMediumDate(DateTime.fromMillisecondsSinceEpoch(end.toInt()))}',
                        ].join(' \u00b7 ')),
                      ),
                    ),
                ]);
              },
            ),
          ),
        ]),
      );
}
