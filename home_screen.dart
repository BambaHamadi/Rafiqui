import 'package:flutter/material.dart';

import '../bank_api.dart';

class HomeScreen extends StatelessWidget {
  final BankApi api;
  const HomeScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('رفيقي')),
      body: FutureBuilder<double>(
        future: api.fetchBalance(),
        builder: (context, snapshot) {
          final balance = snapshot.data;
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('الرصيد المتاح'),
                      const SizedBox(height: 6),
                      Text(
                        balance == null ? '...' : '${balance.toStringAsFixed(2)} MRU',
                        style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
