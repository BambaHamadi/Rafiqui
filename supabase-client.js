import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// هذه بيانات الاتصال العامة لمشروع Supabase الخاص بالتطبيق.
// لا تضع service_role key في المتصفح مطلقاً.
const SUPABASE_URL = "https://dpjvzlmanofecloqvvdz.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRwanZ6bG1hbm9mZWNsb3F2dmR6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4ODA1MTQsImV4cCI6MjExMzQ1NjUxNH0.p43QaiXn3E45SQEYdx3r2FHqufOtP9cGHJnnStZvGrg";
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export function normalizeMauritaniaPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  const local = digits.startsWith("222") ? digits.slice(3) : digits;
  if (!/^[234]\d{7}$/.test(local)) throw new Error("أدخل رقم هاتف موريتاني صحيحاً من 8 أرقام.");
  return `+222${local}`;
}
export function friendlyError(error) {
  const message = error?.message || "حدث خطأ غير متوقع.";
  if (/invalid login credentials/i.test(message)) return "رقم الهاتف أو كلمة المرور غير صحيحين.";
  if (/phone.*not.*enabled|unsupported phone provider/i.test(message)) return "تسجيل الدخول بالهاتف غير مفعّل في Supabase.";
  if (/sms provider|twilio|messagebird|vonage/i.test(message)) return "خدمة إرسال رمز التحقق غير مُعدّة. راجع إعدادات SMS في Supabase.";
  if (/rate limit|too many requests/i.test(message)) return "تم طلب رموز كثيرة. انتظر قليلاً ثم حاول مجدداً.";
  if (/otp.*expired|token.*expired/i.test(message)) return "انتهت صلاحية رمز التحقق. اطلب رمزاً جديداً.";
  return message;
}
