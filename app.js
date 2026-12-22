
import { supabase } from './supabase.js';

const $ = (id) => document.getElementById(id);

const splash = $('splash');
const app = $('app');

setTimeout(() => {
  if (splash) {
    splash.classList.add('fade-out');
    setTimeout(() => {
      splash.remove();
      app?.classList.remove('hidden');
    }, 450);
  }
}, 2300);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

let pendingProfile = null;
let currentUser = null;
let isAdmin = false;

function message(text, bad = false) {
  const el = $('authMessage');
  if (!el) return;
  el.textContent = text;
  el.className = 'message ' + (bad ? 'error' : 'success');
}

function notice(text) {
  const n = $('notice');
  if (!n) return;
  n.textContent = text;
  n.classList.add('show');
  setTimeout(() => n.classList.remove('show'), 3200);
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

document.querySelectorAll('.tab').forEach(b => {
  b.addEventListener('click', () => tab(b.dataset.tab));
});

// إنشاء واجهة لوحة الإدارة
function createAdminInterface() {
  if ($('adminView')) return;

  const style = document.createElement('style');
  style.textContent = `
    #adminView { padding:16px; color:var(--text); }
    .admin-header { display:flex; justify-content:space-between;
      align-items:center; gap:10px; margin-bottom:18px; }
    .admin-card { background:var(--panel); border:1px solid var(--line);
      border-radius:14px; padding:14px; margin-bottom:12px; }
    .admin-stat { display:grid; grid-template-columns:repeat(2,1fr); gap:10px; }
    .admin-stat .admin-card { margin:0; }
    .admin-value { color:var(--gold); font-size:23px; font-weight:800; }
    .admin-user { display:flex; justify-content:space-between;
      align-items:center; gap:10px; flex-wrap:wrap; }
    .admin-muted { color:var(--muted); font-size:13px; }
    .admin-btn { border:1px solid var(--gold); background:transparent;
      color:var(--gold); border-radius:9px; padding:8px 12px;
      cursor:pointer; font-family:inherit; }
    .admin-btn.primary { background:var(--gold); color:#071426; }
    .admin-section-title { margin:22px 0 10px; font-size:17px; }
    .admin-error { color:#ff7777; padding:10px 0; }
    .admin-status { font-size:12px; padding:4px 8px; border-radius:20px; }
    .admin-status.active { color:#24d69b; background:#124535; }
    .admin-status.suspended { color:#ff8888; background:#502626; }
  `;
  document.head.appendChild(style);

  const view = document.createElement('section');
  view.id = 'adminView';
  view.className = 'hidden';

  view.innerHTML = `
    <div class="admin-header">
      <div>
        <h2>لوحة إدارة RAFIQI BANK</h2>
        <div class="admin-muted">إدارة الأعضاء ومتابعة النشاط</div>
      </div>
      <button class="admin-btn" id="adminBack">رجوع</button>
    </div>

    <div class="admin-stat">
      <div class="admin-card">
        <div class="admin-muted">عدد الأعضاء</div>
        <div class="admin-value" id="adminUsersCount">—</div>
      </div>
      <div class="admin-card">
        <div class="admin-muted">الحسابات الموقوفة</div>
        <div class="admin-value" id="adminSuspendedCount">—</div>
      </div>
    </div>

    <div class="admin-header" style="margin-top:18px">
      <h3>الأعضاء</h3>
      <button class="admin-btn primary" id="adminRefresh">تحديث البيانات</button>
    </div>
    <div id="adminUsers"></div>

    <h3 class="admin-section-title">سجل تسجيل الدخول</h3>
    <div id="adminActivity"></div>

    <h3 class="admin-section-title">سجل المعاملات</h3>
    <div id="adminTransactions"></div>

    <div id="adminError" class="admin-error"></div>
  `;

  $('app')?.appendChild(view);

  $('adminBack').onclick = () => {
    view.classList.add('hidden');
    $('homeView')?.classList.remove('hidden');
  };

  $('adminRefresh').onclick = openAdmin;
}

// إضافة زر لوحة الإدارة
function showAdminButton() {
  if (!isAdmin || $('openAdminBtn')) return;

  const button = document.createElement('button');
  button.id = 'openAdminBtn';
  button.className = 'admin-btn primary';
  button.textContent = 'لوحة الإدارة';

  button.style.cssText =
    'display:block;width:100%;margin:15px 0;padding:13px;font-family:inherit';

  button.onclick = openAdmin;
  $('homeView')?.appendChild(button);
}

function hideAdminButton() {
  $('openAdminBtn')?.remove();
}

// إنشاء حساب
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

  if (!full_name || !national_id || !password) {
    message('أكمل جميع البيانات المطلوبة.', true);
    return;
  }

  const btn = e.submitter;
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'جارٍ إرسال الرمز…';
  }

  pendingProfile = { phone, full_name, national_id, email };

  try {
    const { error } = await supabase.auth.signUp({
      phone,
      password,
      options: {
        data: { full_name, email }
      }
    });

    if (error) throw error;

    $('registerForm').classList.add('hidden');
    $('otpForm').classList.remove('hidden');
    message('تم طلب رمز التحقق. افحص رسائل هاتفك.');
  } catch (err) {
    message(err.message || 'تعذر إرسال رمز SMS. تحقق من إعداد المزود.', true);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'إرسال رمز SMS';
    }
  }
});

// التحقق من رمز الهاتف
$('otpForm')?.addEventListener('submit', async e => {
  e.preventDefault();

  if (!pendingProfile) {
    message('ابدأ إنشاء الحساب من جديد.', true);
    return;
  }

  const btn = e.submitter;
  if (btn) btn.disabled = true;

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
        full_name: pendingProfile.full_name,
        phone: pendingProfile.phone,
        national_id: pendingProfile.national_id,
        email: pendingProfile.email,
        status: 'active'
      }, { onConflict: 'id' });

    if (profileError) throw profileError;

    pendingProfile = null;
    await showHome();
  } catch (err) {
    message(err.message || 'رمز التحقق غير صحيح أو انتهت صلاحيته.', true);
  } finally {
    if (btn) btn.disabled = false;
  }
});

$('backToRegister')?.addEventListener('click', () => tab('register'));

// تسجيل الدخول
$('loginForm')?.addEventListener('submit', async e => {
  e.preventDefault();

  const btn = e.submitter;
  if (btn) btn.disabled = true;

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      phone: $('loginPhone').value.trim(),
      password: $('loginPassword').value
    });

    if (error) throw error;

    if (data.user) {
      await supabase.from('login_activity').insert({
        user_id: data.user.id,
        event_type: 'login'
      });
    }

    await showHome();
  } catch (err) {
    message(err.message || 'تعذر تسجيل الدخول.', true);
  } finally {
    if (btn) btn.disabled = false;
  }
});

// التحقق من الحساب وعرض الصفحة الرئيسية
async function showHome() {
  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError || !user) return;

  currentUser = user;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('full_name,phone,email,status')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    notice('تعذر تحميل بيانات الحساب.');
    return;
  }

  if (profile?.status === 'suspended') {
    await supabase.auth.signOut();
    currentUser = null;
    isAdmin = false;
    hideAdminButton();
    $('homeView')?.classList.add('hidden');
    $('supportView')?.classList.add('hidden');
    $('authView')?.classList.remove('hidden');
    message('هذا الحساب موقوف. يرجى التواصل مع الإدارة.', true);
    return;
  }

  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();

  isAdmin = roleData?.role === 'admin';

  $('authView')?.classList.add('hidden');
  $('homeView')?.classList.remove('hidden');
  $('supportView')?.classList.add('hidden');
  $('adminView')?.classList.add('hidden');

  if ($('profileName')) {
    $('profileName').textContent =
      profile?.full_name || user.user_metadata?.full_name || 'مرحباً بك';
  }

  if ($('profilePhone')) {
    $('profilePhone').textContent = profile?.phone || user.phone || '';
  }

  if ($('balance')) $('balance').textContent = '0 MRU';

  if (isAdmin) {
    createAdminInterface();
    showAdminButton();
  } else {
    hideAdminButton();
  }
}

// فتح لوحة الإدارة والتحقق من الصلاحية مجدداً
async function openAdmin() {
  const errorBox = $('adminError');
  if (errorBox) errorBox.textContent = '';

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    notice('يرجى تسجيل الدخول أولاً.');
    return;
  }

  const { data: roleData, error: roleError } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (roleError || roleData?.role !== 'admin') {
    notice('ليس لديك صلاحية الدخول إلى لوحة الإدارة.');
    return;
  }

  isAdmin = true;
  createAdminInterface();

  $('homeView')?.classList.add('hidden');
  $('supportView')?.classList.add('hidden');
  $('adminView')?.classList.remove('hidden');

  await loadAdminData();
}

// تحميل بيانات لوحة الإدارة
async function loadAdminData() {
  const usersBox = $('adminUsers');
  const activityBox = $('adminActivity');
  const transactionsBox = $('adminTransactions');
  const errorBox = $('adminError');

  usersBox.textContent = 'جارٍ تحميل الأعضاء…';
  activityBox.textContent = 'جارٍ تحميل النشاط…';
  transactionsBox.textContent = 'جارٍ تحميل المعاملات…';

  const [usersResult, activityResult, transactionsResult] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('id,full_name,phone,email,status,created_at')
        .order('created_at', { ascending: false }),

      supabase
        .from('login_activity')
        .select('user_id,event_type,created_at')
        .order('created_at', { ascending: false })
        .limit(30),

      supabase
        .from('transactions')
        .select('user_id,transaction_type,amount,description,status,created_at')
        .order('created_at', { ascending: false })
        .limit(30)
    ]);

  if (usersResult.error) {
    errorBox.textContent = 'تعذر تحميل الأعضاء: ' + usersResult.error.message;
    usersBox.textContent = '';
    return;
  }

  const users = usersResult.data || [];

  $('adminUsersCount').textContent = users.length;
  $('adminSuspendedCount').textContent =
    users.filter(u => u.status === 'suspended').length;

  usersBox.replaceChildren();

  if (!users.length) {
    usersBox.textContent = 'لا يوجد أعضاء حالياً.';
  }

  users.forEach(user => {
    const card = document.createElement('div');
    card.className = 'admin-card';

    const row = document.createElement('div');
    row.className = 'admin-user';

    const info = document.createElement('div');

    const name = document.createElement('strong');
    name.textContent = user.full_name || 'بدون اسم';

    const phone = document.createElement('div');
    phone.className = 'admin-muted';
    phone.textContent = user.phone || 'لا يوجد رقم';

    const email = document.createElement('div');
    email.className = 'admin-muted';
    email.textContent = user.email || '';

    const status = document.createElement('span');
    status.className = 'admin-status ' +
      (user.status === 'suspended' ? 'suspended' : 'active');
    status.textContent =
      user.status === 'suspended' ? 'موقوف' : 'نشط';

    info.append(name, phone, email, status);

    const action = document.createElement('button');
    action.className = 'admin-btn';
    action.textContent =
      user.status === 'suspended' ? 'تفعيل الحساب' : 'إيقاف الحساب';

    action.onclick = () => changeUserStatus(
      user.id,
      user.status === 'suspended' ? 'active' : 'suspended'
    );

    row.append(info, action);
    card.appendChild(row);
    usersBox.appendChild(card);
  });

  // سجل النشاط
  activityBox.replaceChildren();

  if (activityResult.error) {
    activityBox.textContent = 'تعذر تحميل سجل النشاط.';
  } else if (!activityResult.data?.length) {
    activityBox.textContent = 'لا توجد أنشطة مسجلة.';
  } else {
    const names = new Map(users.map(u => [u.id, u.full_name || u.phone || u.id]));

    activityResult.data.forEach(item => {
      const card = document.createElement('div');
      card.className = 'admin-card';

      const title = document.createElement('strong');
      title.textContent = names.get(item.user_id) || 'عضو';

      const detail = document.createElement('div');
      detail.className = 'admin-muted';
      detail.textContent =
        (item.event_type || 'نشاط') + ' — ' +
        (item.created_at ? new Date(item.created_at).toLocaleString('ar') : '');

      card.append(title, detail);
      activityBox.appendChild(card);
    });
  }

  // سجل المعاملات
  transactionsBox.replaceChildren();

  if (transactionsResult.error) {
    transactionsBox.textContent = 'تعذر تحميل سجل المعاملات.';
  } else if (!transactionsResult.data?.length) {
    transactionsBox.textContent = 'لا توجد معاملات مسجلة.';
  } else {
    const names = new Map(users.map(u => [u.id, u.full_name || u.phone || u.id]));

    transactionsResult.data.forEach(item => {
      const card = document.createElement('div');
      card.className = 'admin-card';

      const title = document.createElement('strong');
      title.textContent = names.get(item.user_id) || 'عضو';

      const detail = document.createElement('div');
      detail.className = 'admin-muted';
      detail.textContent =
        `${item.transaction_type || 'معاملة'} — ${item.amount ?? ''} MRU`;

      const description = document.createElement('div');
      description.className = 'admin-muted';
      description.textContent = item.description || item.status || '';

      card.append(title, detail, description);
      transactionsBox.appendChild(card);
    });
  }
}

// تغيير حالة عضو
async function changeUserStatus(userId, newStatus) {
  if (!isAdmin) {
    notice('ليس لديك صلاحية.');
    return;
  }

  if (userId === currentUser?.id && newStatus === 'suspended') {
    notice('لا يمكنك إيقاف حساب المدير الذي تستخدمه حالياً.');
    return;
  }

  const { error } = await supabase
    .from('profiles')
    .update({ status: newStatus })
    .eq('id', userId);

  if (error) {
    notice('تعذر تغيير الحالة: ' + error.message);
    return;
  }

  notice(newStatus === 'active' ? 'تم تفعيل الحساب.' : 'تم إيقاف الحساب.');
  await loadAdminData();
}

// تسجيل الخروج
$('logoutBtn')?.addEventListener('click', async () => {
  await supabase.auth.signOut();

  currentUser = null;
  isAdmin = false;
  hideAdminButton();

  $('homeView')?.classList.add('hidden');
  $('adminView')?.classList.add('hidden');
  $('supportView')?.classList.add('hidden');
  $('authView')?.classList.remove('hidden');

  tab('login');
});

// التنقل
$('navHome')?.addEventListener('click', () => {
  $('adminView')?.classList.add('hidden');
  $('supportView')?.classList.add('hidden');
  $('homeView')?.classList.remove('hidden');
  $('navHome').classList.add('nav-active');
  $('navSupport')?.classList.remove('nav-active');
});

function support() {
  $('homeView')?.classList.add('hidden');
  $('adminView')?.classList.add('hidden');
  $('authView')?.classList.add('hidden');
  $('supportView')?.classList.remove('hidden');

  $('navSupport')?.classList.add('nav-active');
  $('navHome')?.classList.remove('nav-active');
}

$('navSupport')?.addEventListener('click', () => {
  if ($('authView')?.classList.contains('hidden')) {
    support();
  } else {
    notice('سجّل الدخول أولاً للوصول إلى الدعم.');
  }
});

$('helpTop')?.addEventListener('click', () => {
  if (!$('authView')?.classList.contains('hidden')) {
    notice('للمساعدة: +222 48 43 60 80');
  } else {
    support();
  }
});

$('backHome')?.addEventListener('click', () => {
  $('supportView')?.classList.add('hidden');
  $('homeView')?.classList.remove('hidden');
});

// الخدمات التجريبية
document.querySelectorAll('.service').forEach(button => {
  button.onclick = () => {
    notice(
      button.dataset.service +
      ' — خدمة تجريبية، غير متاحة للمعاملات المالية الحقيقية حالياً.'
    );
  };
});

// استعادة الجلسة عند فتح التطبيق
supabase.auth.getSession().then(({ data, error }) => {
  if (!error && data.session) showHome();
});
