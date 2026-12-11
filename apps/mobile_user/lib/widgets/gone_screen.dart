import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'brand_header.dart';
import 'red_header.dart';

/// Shown when a deal or store is gone: a header with Back plus a button, so nobody is stuck.
Widget goneScreen(BuildContext context, String message, {IconData icon = Icons.local_offer_outlined}) => Column(children: [
      const RedHeader(title: '', back: true),
      Expanded(
        child: EmptyState(message,
            icon: icon,
            action: FilledButton(onPressed: () => context.canPop() ? context.pop() : context.go('/home'), child: const Text('Go back'))),
      ),
    ]);
