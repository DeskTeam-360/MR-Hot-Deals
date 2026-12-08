import 'package:flutter/material.dart';

import '../../widgets/brand_header.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const BrandBar(showBack: false),
        body: ListView(
          children: const [
            ListTile(leading: Icon(Icons.person), title: Text('Sign in / Account')),
            ListTile(leading: Icon(Icons.bookmark_border), title: Text('Saved Deals')),
            ListTile(leading: Icon(Icons.receipt_long), title: Text('Purchase History')),
            ListTile(leading: Icon(Icons.help_outline), title: Text('Help')),
          ],
        ),
      );
}
