import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Public project configuration. The publishable key is intended for browser use.
const SUPABASE_URL = 'https://dpjvzlmanofecloqvvdz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_3BRiPpsJ7VQLvISXkl6cXQ_zn0arRUb';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

export function normalizeMauritaniaPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  const local = digits.startsWith('222') ? digits.slice(3) : digits;
  if (!/^[234]\d{7}$/.test(local)) throw new Error('أدخل رقم هاتف موريتاني صحيحاً من 8 أرقام.');
  return `+222${local}`;
}

export function friendlyError(error) {
  const message = error?.message || String(error || 'حدث خطأ غير معروف.');
  if (/invalid login credentials/i.test(message)) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  if (/email not confirmed/i.test(message)) return 'يرجى تأكيد بريدك الإلكتروني من الرسالة التي أرسلناها إليك.';
  if (/user already registered/i.test(message)) return 'هذا البريد مسجل من قبل. انتقل إلى تسجيل الدخول.';
  if (/rate limit/i.test(message)) return 'تم تجاوز حد إرسال الرسائل مؤقتاً. حاول لاحقاً.';
  return message;
}
