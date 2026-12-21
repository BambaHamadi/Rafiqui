import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../bank_api.dart';

class OpenAccountScreen extends StatefulWidget {
  final BankApi api;
  const OpenAccountScreen({super.key, required this.api});

  @override
  State<OpenAccountScreen> createState() => _OpenAccountScreenState();
}

class _OpenAccountScreenState extends State<OpenAccountScreen> {
  final _personalKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _nid = TextEditingController();
  final _phone = TextEditingController();
  DateTime? _dob;
  XFile? _idImage;
  XFile? _selfie;
  bool _terms = false;
  bool _busy = false;
  int _step = 0;

  @override
  void dispose() {
    _name.dispose();
    _nid.dispose();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _pick(bool isId) async {
    final file = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      imageQuality: 80,
    );
    if (file == null) return;
    setState(() => isId ? _idImage = file : _selfie = file);
  }

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime(now.year - 25),
      firstDate: DateTime(1920),
      lastDate: DateTime(now.year - 18, now.month, now.day),
    );
    if (picked != null) setState(() => _dob = picked);
  }

  Future<void> _submit() async {
    if (!_terms || _idImage == null || _selfie == null || _dob == null) return;
    setState(() => _busy = true);
    try {
      final ref = await widget.api.openAccount(
        OpenAccountRequest(
          fullName: _name.text.trim(),
          dateOfBirth: _dob!,
          nationalId: _nid.text.trim(),
          phone: _phone.text.trim(),
          idImagePath: _idImage!.path,
          selfiePath: _selfie!.path,
        ),
      );
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('تم استلام الطلب'),
          content: Text('رقم الطلب: $ref\nسيتواصل معك البنك لاستكمال الإجراءات.'),
          actions: [
            TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('حسناً')),
          ],
        ),
      );
      if (mounted) Navigator.of(context).pop();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _next() {
    if (_step == 0 && !(_personalKey.currentState?.validate() ?? false)) return;
    if (_step == 0 && _dob == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('اختر تاريخ الميلاد')),
      );
      return;
    }
    if (_step == 1 && (_idImage == null || _selfie == null)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('ارفع الصورتين للمتابعة')),
      );
      return;
    }
    setState(() => _step++);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('فتح حساب جديد')),
      body: Stepper(
        type: StepperType.vertical,
        currentStep: _step,
        onStepContinue: _busy ? null : (_step == 2 ? (_terms ? _submit : null) : _next),
        onStepCancel: _step == 0 || _busy ? null : () => setState(() => _step--),
        controlsBuilder: (context, details) => Padding(
          padding: const EdgeInsets.only(top: 16),
          child: Row(
            children: [
              FilledButton(
                onPressed: details.onStepContinue,
                child: _busy && _step == 2
                    ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(_step == 2 ? 'تقديم الطلب' : 'التالي'),
              ),
              const SizedBox(width: 12),
              if (_step > 0)
                TextButton(onPressed: details.onStepCancel, child: const Text('رجوع')),
            ],
          ),
        ),
        steps: [
          Step(
            title: const Text('البيانات الشخصية'),
            isActive: _step >= 0,
            content: Form(
              key: _personalKey,
              child: Column(
                children: [
                  TextFormField(
                    controller: _name,
                    decoration: const InputDecoration(labelText: 'الاسم الكامل كما في الهوية'),
                    validator: (v) => (v == null || v.trim().length < 6) ? 'أدخل الاسم الكامل' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _nid,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(labelText: 'رقم الهوية الوطنية'),
                    validator: (v) => (v == null || v.trim().isEmpty) ? 'أدخل رقم الهوية' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _phone,
                    keyboardType: TextInputType.phone,
                    textDirection: TextDirection.ltr,
                    decoration: const InputDecoration(labelText: 'رقم الهاتف'),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton(
                    onPressed: _pickDob,
                    child: Text(_dob == null
                        ? 'اختر تاريخ الميلاد'
                        : '${_dob!.year}-${_dob!.month.toString().padLeft(2, '0')}-${_dob!.day.toString().padLeft(2, '0')}'),
                  ),
                ],
              ),
            ),
          ),
          Step(
            title: const Text('التحقق من الهوية'),
            isActive: _step >= 1,
            content: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _ImageRow(
                  label: 'صورة الهوية (الوجه الأمامي)',
                  file: _idImage,
                  onPick: () => _pick(true),
                ),
                const SizedBox(height: 12),
                _ImageRow(
                  label: 'صورة شخصية واضحة',
                  file: _selfie,
                  onPick: () => _pick(false),
                ),
              ],
            ),
          ),
          Step(
            title: const Text('المراجعة والموافقة'),
            isActive: _step >= 2,
            content: CheckboxListTile(
              value: _terms,
              onChanged: (v) => setState(() => _terms = v ?? false),
              controlAffinity: ListTileControlAffinity.leading,
              title: const Text('أوافق على شروط الاستخدام وسياسة الخصوصية'),
            ),
          ),
        ],
      ),
    );
  }
}

class _ImageRow extends StatelessWidget {
  final String label;
  final XFile? file;
  final VoidCallback onPick;

  const _ImageRow({required this.label, required this.file, required this.onPick});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        if (file != null)
          ClipRRect(
            borderRadius: BorderRadius.circular(10),
            child: Image.file(File(file!.path), width: 56, height: 56, fit: BoxFit.cover),
          )
        else
          const SizedBox(width: 56, height: 56, child: Icon(Icons.image_outlined)),
        const SizedBox(width: 12),
        Expanded(child: Text(label)),
        TextButton(onPressed: onPick, child: Text(file == null ? 'رفع' : 'تغيير')),
      ],
    );
  }
}
