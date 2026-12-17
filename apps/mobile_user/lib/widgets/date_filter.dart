import 'package:flutter/material.dart';

/// The dates a list is read for. `to` is null for the presets, which run up to now.
class DateFilter {
  const DateFilter._(this.from, this.to, this.days);
  factory DateFilter.last(int days) {
    final n = DateTime.now();
    return DateFilter._(DateTime(n.year, n.month, n.day - days + 1), null, days);
  }
  factory DateFilter.between(DateTime from, DateTime to) =>
      DateFilter._(DateTime(from.year, from.month, from.day), DateTime(to.year, to.month, to.day + 1), null);

  final DateTime from;
  final DateTime? to; // exclusive
  final int? days;

  bool contains(DateTime d) => !d.isBefore(from) && (to == null || d.isBefore(to!));
}

/// Last 7 / 30 / 90 days, or dates picked from a calendar.
class DateFilterBar extends StatelessWidget {
  const DateFilterBar({super.key, required this.value, required this.onChanged});
  final DateFilter value;
  final ValueChanged<DateFilter> onChanged;

  @override
  Widget build(BuildContext context) {
    final l = MaterialLocalizations.of(context);
    final custom = value.days == null;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Row(children: [
        for (final n in const [7, 30, 90])
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: ChoiceChip(label: Text('$n days'), selected: value.days == n, showCheckmark: false, onSelected: (_) => onChanged(DateFilter.last(n))),
          ),
        ChoiceChip(
          avatar: const Icon(Icons.calendar_today, size: 16),
          label: Text(custom ? '${l.formatShortMonthDay(value.from)} - ${l.formatShortMonthDay(value.to!.subtract(const Duration(hours: 12)))}' : 'Pick dates'),
          selected: custom,
          showCheckmark: false,
          onSelected: (_) async {
            final r = await showDateRangePicker(context: context, firstDate: DateTime(2024), lastDate: DateTime.now());
            if (r != null) onChanged(DateFilter.between(r.start, r.end));
          },
        ),
      ]),
    );
  }
}
