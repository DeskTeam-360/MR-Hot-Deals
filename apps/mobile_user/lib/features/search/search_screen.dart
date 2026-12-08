import 'package:flutter/material.dart';

import '../../widgets/brand_header.dart';
import '../../widgets/deal_cards.dart';

class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  String _query = '';

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const BrandBar(),
        body: Column(children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: TextField(
              autofocus: true,
              onChanged: (v) => setState(() => _query = v),
              decoration: const InputDecoration(
                  hintText: 'Store, deal or tag…', prefixIcon: Icon(Icons.search), border: OutlineInputBorder()),
            ),
          ),
          Expanded(
            child: CatalogBuilder(builder: (context, catalog) {
              final results = catalog.search(_query);
              if (_query.trim().isEmpty) return const EmptyState('Type to search.', icon: Icons.search);
              if (results.isEmpty) return const EmptyState('Nothing matches that search.');
              return ListView(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                children: [for (final c in results) DealRow(catalog: catalog, coupon: c)],
              );
            }),
          ),
        ]),
      );
}
