<script type="module" src="./app.js?v=4"></script>
// تسجيل الدخول بالبريد للمدير أو الهاتف للعضو
$('loginForm')?.addEventListener('submit', async e => {
  e.preventDefault();

  const btn = e.submitter;
  const loginValue = $('loginPhone').value.trim();
  const password = $('loginPassword').value;

  if (!loginValue || !password) {
    message('أدخل البريد الإلكتروني أو رقم الهاتف وكلمة المرور.', true);
    return;
  }

  if (btn) btn.disabled = true;

  try {
    let result;

    if (loginValue.includes('@')) {
      // تسجيل الدخول بالبريد الإلكتروني
      result = await supabase.auth.signInWithPassword({
        email: loginValue,
        password
      });
    } else {
      // تسجيل الدخول برقم الهاتف
      result = await supabase.auth.signInWithPassword({
        phone: loginValue,
        password
      });
    }

    if (result.error) throw result.error;

    const user = result.data.user;

    if (user) {
      await supabase.from('login_activity').insert({
        user_id: user.id,
        event_type: 'login'
      });
    }

    await showHome();

  } catch (err) {
    message(err.message || 'البريد أو الهاتف أو كلمة المرور غير صحيحة.', true);
  } finally {
    if (btn) btn.disabled = false;
  }
});
