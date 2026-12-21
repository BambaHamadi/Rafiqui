import 'package:flutter/material.dart';

import 'bank_api.dart';
import 'screens/login_screen.dart';

void main() {
  runApp(const RafiqiApp(api: MockBankApi()));
}

class RafiqiApp extends StatelessWidget {
  final BankApi api;
  const RafiqiApp({super.key, required this.api});

  static const _brand = Color(0xFF0F6B5C);
  static const _gold = Color(0xFFD99A2B);

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'رفيقي',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(seedColor: _brand, primary: _brand, secondary: _gold),
        inputDecorationTheme: InputDecorationTheme(
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
          filled: true,
          fillColor: Colors.white,
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            minimumSize: const Size.fromHeight(52),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          ),
        ),
      ),
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: child!,
      ),
      home: LoginScreen(api: api),
    );
  }
}
