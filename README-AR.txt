RAFIQI BANK - بداية خادم Vercel

محتويات الحزمة:
- package.json
- .env.example
- .gitignore
- api/health.js

طريقة الرفع:
1) فك ضغط الملف.
2) ارفع الملفات والمجلد api إلى جذر مستودع RAFIQI نفسه، بجانب index.html و app.js.
3) لا تستبدل ملفات الموقع الحالية ولا تحذفها.
4) ارفع التغييرات إلى GitHub وانتظر إعادة النشر على Vercel.
5) افتح:
   https://rafiqui.vercel.app/api/health

النتيجة المتوقعة:
{
  "success": true,
  "app": "RAFIQI BANK",
  "server": "online",
  "database": "not_checked",
  "mode": "safe-read-only"
}

مهم:
- نجاح health يعني أن واجهة API تعمل فقط؛ لا يعني أن قاعدة البيانات اتصلت.
- لا يحتوي هذا الإصدار على عمليات إيداع أو سحب أو تحويل.
- لا تضف service_role أو أي مفتاح سري إلى ملفات الموقع أو GitHub.
- لا تنشئ ملف .env حقيقياً داخل المستودع.
- سنضيف اتصال Supabase الآمن بعد التأكد من نشر هذه المرحلة.
