// طبقة الربط مع البنك.
// هذا الملف يحدد العقد فقط. النسخة الحقيقية تُنفَّذ بعد أن يزوّد البنك
// واجهته البرمجية (endpoints ومتطلبات الأمان والتحقق من الهوية).
// لا تضع أي مفاتيح سرية في تطبيق الهاتف.

class OpenAccountRequest {
  final String fullName;
  final DateTime dateOfBirth;
  final String nationalId;
  final String phone;
  final String idImagePath;
  final String selfiePath;

  const OpenAccountRequest({
    required this.fullName,
    required this.dateOfBirth,
    required this.nationalId,
    required this.phone,
    required this.idImagePath,
    required this.selfiePath,
  });
}

abstract class BankApi {
  /// يرسل رمز تحقق لاسم الهاتف.
  Future<void> requestOtp(String phone);

  /// يتحقق من الرمز، ويعيد true عند النجاح.
  Future<bool> verifyOtp(String phone, String code);

  /// يقدم طلب فتح الحساب، ويعيد رقم الطلب.
  Future<String> openAccount(OpenAccountRequest request);

  /// يعيد الرصيد المتاح للمستخدم الحالي.
  Future<double> fetchBalance();
}

/// تنفيذ تجريبي يعمل دون اتصال، ويقبل الرمز 123456 فقط.
class MockBankApi implements BankApi {
  @override
  Future<void> requestOtp(String phone) async {
    await Future<void>.delayed(const Duration(milliseconds: 600));
  }

  @override
  Future<bool> verifyOtp(String phone, String code) async {
    await Future<void>.delayed(const Duration(milliseconds: 600));
    return code == '123456';
  }

  @override
  Future<String> openAccount(OpenAccountRequest request) async {
    await Future<void>.delayed(const Duration(seconds: 1));
    return 'APP-${DateTime.now().millisecondsSinceEpoch}';
  }

  @override
  Future<double> fetchBalance() async => 12450.00;
}
