
import { supabase } from './supabase.js';

const $ = id => document.getElementById(id);

let currentUser = null;
let isAdmin = false;
let pendingProfile = null;

function notice(text) {
  const el = $('notice');
  if (el) {
    el.textContent = text;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 4000);
  } else {
    alert(text);
  }
}

function message(text, error = false) {
  const el = $('authMessage');
  if (!el) return;
  el.textContent = text;
  el.className = 'message ' + (error ? 'error' : 'success');
}

function tab(name) {
  document.querySelectorAll('.tab').forEach(b =>
    b.classList.toggle('active', b.dataset.tab === name)
  );
  $('loginForm')?.classList.toggle('hidden', name !== 'login');
  $('registerForm')?.classList.toggle('hidden', name !== 'register');
  $('otpForm')?.classList.add('hidden');
  message('');
}

// شاشة البداية
const splash = $('splash');
const app = $('app');

if (splash && app) {
  setTimeout(() => {
    splash.classList.add('fade-out');
    setTimeout(() => {
      splash.remove();
      app.classList.remove('hidden');
    }, 450);
  }, 2300);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// إنشاء زر الإدارة
function createAdminButton() {
  let btn = $('openAdminBtn');

  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'openAdminBtn';
    btn.type = 'button';
    btn.textContent = 'لوحة إدارة RAFIQI BANK';

    btn.style.cssText = `
      display:block;
      width:100%;
      margin:18px 0;
      padding:15px;
      background:#d9b66b;
      color:#071426;
      border:0;
      border-radius:12px;
      font-size:16px;
      font-weight:bold;
      font-family:inherit;
      cursor:pointer;
    `;

    $('homeView')?.appendChild(btn);
  }

  btn.onclick = openAdmin;
}

function removeAdminButton() {
  $('openAdminBtn')?.remove();
}

// واجهة الإدارة
function createAdminView() {
  if ($('adminView')) return;

  const section = document.createElement('section');
  section.id = 'adminView';
  section.className = 'hidden';

  section.style.cssText = `
    padding:16px;
    color:var(--text,#fff);
  `;

  section.innerHTML = `
    <h2>لوحة إدارة RAFIQI BANK</h2>
    <p>إدارة الأعضاء ومتابعة النشاط</p>

    <button id="adminBack"
      style="padding:12px;border-radius:10px;margin-bottom:15px">
      العودة للرئيسية
    </button>

    <div class="admin-card">
      <h3>عدد الأعضاء</h3>
      <strong id="adminCount">0</strong>
    </div>

    <h3>الأعضاء</h3>
    <div id="adminUsers">جارٍ التحميل...</div>

    <h3>سجل الدخول</h3>
    <div id="adminActivity">جارٍ التحميل...</div>

    <h3>المعاملات</h3>
    <div id="adminTransactions">جارٍ التحميل...</div>

    <p id="adminError" style="color:#ff7777"></p>
  `;

  $('app')?.appendChild(section);

  $('adminBack').onclick = () => {
    section.classList.add('hidden');
    $('homeView')?.classList.remove('hidden');
  };
}

// فحص صلاحية المدير
async function checkAdmin(userId) {
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Admin role error:', error);
    return false;
  }

  console.log('RAFIQI ADMIN ROLE:', data?.role);
  return data?.role === 'admin';
}

// الصفحة الرئيسية
async function showHome() {
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) return;

  currentUser = user;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('full_name,phone,status')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    notice('تعذر تحميل بيانات الحساب: ' + profileError.message);
    return;
  }

  if (profile?.status === 'suspended') {
    await supabase.auth.signOut();
    currentUser = null;
    $('homeView')?.classList.add('hidden');
    $('authView')?.classList.remove('hidden');
    message('حسابك موقوف. يرجى التواصل مع الإدارة.', true);
    return;
  }

  isAdmin = await checkAdmin(user.id);

  $('authView')?.classList.add('hidden');
  $('homeView')?.classList.remove('hidden');
  $('supportView')?.classList.add('hidden');
  $('adminView')?.classList.add('hidden');

  if ($('profileName')) {
    $('profileName').textContent =
      profile?.full_name || 'مرحباً بك';
  }

  if ($('profilePhone')) {
    $('profilePhone').textContent =
      profile?.phone || user.phone || '';
  }

  if ($('balance')) {
    $('balance').textContent = '0 MRU';
  }

  if (isAdmin) {
    createAdminView();
    createAdminButton();
    notice('تم التعرف على حساب المدير بنجاح.');
  } else {
    removeAdminButton();
  }

  console.log('RAFIQI BANK:', {
    user: user.id,
    isAdmin
  });
}

// فتح لوحة الإدارة
async function openAdmin() {
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    notice('يرجى تسجيل الدخول.');
    return;
  }

  const allowed = await checkAdmin(user.id);

  if (!allowed) {
    notice('ليس لديك صلاحية المدير.');
    return;
  }

  $('homeView')?.classList.add('hidden');
  $('supportView')?.classList.add('hidden');
  $('adminView')?.classList.remove('hidden');

  await loadAdminData();
}

// تحميل بيانات الإدارة
async function loadAdminData() {
  const errorBox = $('adminError');
  errorBox.textContent = '';

  const { data: users, error } = await supabase
    .from('profiles')
    .select('id,full_name,phone,email,status,created_at')
    .order('created_at', { ascending: false });

  if (error) {
    errorBox.textContent = 'خطأ الأعضاء: ' + error.message;
    return;
  }

  $('adminCount').textContent = users.length;

  const userBox = $('adminUsers');
  userBox.replaceChildren();

  users.forEach(user => {
    const card = document.createElement('div');
    card.className = 'admin-card';
    card.style.cssText =
      'background:var(--panel,#10243c);padding:14px;margin:10px 0;border-radius:12px';

    const name = document.createElement('strong');
    name.textContent = user.full_name || 'بدون اسم';

    const phone = document.createElement('p');
    phone.textContent = user.phone || '';

    const status = document.createElement('p');
    status.textContent =
      user.status === 'suspended' ? 'الحساب موقوف' : 'الحساب نشط';

    const button = document.createElement('button');
    button.textContent =
      user.status === 'suspended' ? 'تفعيل الحساب' : 'إيقاف الحساب';

    button.onclick = async () => {
      if (user.id === currentUser?.id) {
        notice('لا يمكنك إيقاف حساب المدير الحالي.');
        return;
      }

      const newStatus =
        user.status === 'suspended' ? 'active' : 'suspended';

      const { error } = await supabase
        .from('profiles')
        .update({ status: newStatus })
        .eq('id', user.id);

      if (error) {
        notice('تعذر تغيير حالة الحساب: ' + error.message);
        return;
      }

      notice('تم تحديث حالة الحساب.');
      await loadAdminData();
    };

    card.append(name, phone, status, button);
    userBox.appendChild(card);
  });

  // سجل الدخول
  const { data: activity, error: activityError } = await supabase
    .from('login_activity')
    .select('user_id,event_type,created_at')
    .order('created_at', { ascending: false })
    .limit(30);

  const activityBox = $('adminActivity');
  activityBox.replaceChildren();

  if (activityError) {
    activityBox.textContent = activityError.message;
  } else if (!activity?.length) {
    activityBox.textContent = 'لا يوجد نشاط مسجل.';
  } else {
    activity.forEach(item => {
      const p = document.createElement('p');
      p.textContent =
        item.event_type + ' — ' +
        new Date(item.created_at).toLocaleString('ar');
      activityBox.appendChild(p);
    });
  }

  // المعاملات
  const { data: transactions, error: txError } = await supabase
    .from('transactions')
    .select('user_id,transaction_type,amount,status,created_at')
    .order('created_at', { ascending: false })
    .limit(30);

  const txBox = $('adminTransactions');
  txBox.replaceChildren();

  if (txError) {
    txBox.textContent = txError.message;
  } else if (!transactions?.length) {
    txBox.textContent = 'لا توجد معاملات مسجلة.';
  } else {
    transactions.forEach(tx => {
      const p = document.createElement('p');
      p.textContent =
        `${tx.transaction_type || 'معاملة'} — ${tx.amount ?? ''} MRU`;
      txBox.appendChild(p);
    });
  }
}

// التسجيل
document.querySelectorAll('.tab').forEach(button => {
  button.onclick = () => tab(button.dataset.tab);
});

$('registerForm')?.addEventListener('submit', async e => {
  e.preventDefault();

  const phone = $('regPhone').value.trim();
  const full_name = $('fullName').value.trim();
  const national_id = $('nationalId').value.trim();
  const password = $('regPassword').value;
  const email = $('regEmail').value.trim();

  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    message('اكتب رقم الهاتف بالصيغة الدولية، مثال +222XXXXXXXX', true);
    return;
  }

  pendingProfile = { phone, full_name, national_id, email };

  const btn = e.submitter;
  if (btn) btn.disabled = true;

  try {
    const { error } = await supabase.auth.signUp({
      phone,
      password,
      options: { data: { full_name, email } }
    });

    if (error) throw error;

    $('registerForm').classList.add('hidden');
    $('otpForm').classList.remove('hidden');
    message('تم طلب رمز التحقق. افحص هاتفك.');
  } catch (err) {
    message(err.message, true);
  } finally {
    if (btn) btn.disabled = false;
  }
});

// التحقق من الرمز
$('otpForm')?.addEventListener('submit', async e => {
  e.preventDefault();

  if (!pendingProfile) {
    message('ابدأ التسجيل من جديد.', true);
    return;
  }

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      phone: pendingProfile.phone,
      token: $('otpCode').value.trim(),
      type: 'sms'
    });

    if (error) throw error;

    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({
        id: data.user.id,
        ...pendingProfile,
        status: 'active'
      }, { onConflict: 'id' });

    if (profileError) throw profileError;

    pendingProfile = null;
    await showHome();
  } catch (err) {
    message(err.message, true);
  }
});

$('backToRegister')?.addEventListener('click', () => tab('register'));

// تسجيل الدخول
$('loginForm')?.addEventListener('submit', async e => {
  e.preventDefault();

  const btn = e.submitter;
  if (btn) btn.disabled = true;

  try {
    const { error } = await supabase.auth.signInWithPassword({
      phone: $('loginPhone').value.trim(),
      password: $('loginPassword').value
    });

    if (error) throw error;

    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      await supabase.from('login_activity').insert({
        user_id: user.id,
        event_type: 'login'
      });
    }

    await showHome();
  } catch (err) {
    message(err.message, true);
  } finally {
    if (btn) btn.disabled = false;
  }
});

// تسجيل الخروج
$('logoutBtn')?.addEventListener('click', async () => {
  await supabase.auth.signOut();

  currentUser = null;
  isAdmin = false;

  removeAdminButton();

  $('adminView')?.classList.add('hidden');
  $('homeView')?.classList.add('hidden');
  $('authView')?.classList.remove('hidden');

  tab('login');
});

// التنقل
$('navHome')?.addEventListener('click', () => {
  $('adminView')?.classList.add('hidden');
  $('supportView')?.classList.add('hidden');
  $('homeView')?.classList.remove('hidden');
});

$('navSupport')?.addEventListener('click', () => {
  if (!$('authView')?.classList.contains('hidden')) {
    notice('سجّل الدخول أولاً.');
    return;
  }

  $('homeView')?.classList.add('hidden');
  $('adminView')?.classList.add('hidden');
  $('supportView')?.classList.remove('hidden');
});

$('backHome')?.addEventListener('click', () => {
  $('supportView')?.classList.add('hidden');
  $('homeView')?.classList.remove('hidden');
});

$('helpTop')?.addEventListener('click', () => {
  notice('للمساعدة: +222 48 43 60 80');
});

document.querySelectorAll('.service').forEach(button => {
  button.onclick = () =>
    notice(button.dataset.service + ' — خدمة تجريبية فقط.');
});

// استعادة الجلسة
supabase.auth.getSession().then(({ data, error }) => {
  if (!error && data.session) showHome();
});
