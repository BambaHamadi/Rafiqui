import { supabase } from './supabase.js';

/* RAFIQI BANK - رفيقي بنك */

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(error => {
      console.warn('Service worker:', error);
    });
  });
}

const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const fmt = n => Number(n || 0).toLocaleString('en-US');
const PENDING_KEY = 'rafiqi_pending_registration';
const PAGE_SIZE = 100;

let currentUser = null;
let isAdmin = false;
let pending = readPending();
let noticeTimer = null;
let historyFilter = 'all';
let historyRows = [];

/* ---------- حالة التسجيل المعلّق ---------- */

function readPending() {
  try { return JSON.parse(sessionStorage.getItem(PENDING_KEY)); } catch { return null; }
}
function savePending(data) {
  try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(data)); } catch { /* تجاهل */ }
}
function clearPending() {
  pending = null;
  try { sessionStorage.removeItem(PENDING_KEY); } catch { /* تجاهل */ }
}

/* ---------- الرسائل ---------- */

function authMessage(text, error = false) {
  const el = $('authMessage');
  el.textContent = text;
  el.className = 'message ' + (error ? 'error' : 'success');
}

function toast(text, error = false) {
  const el = $('notice');
  el.textContent = text;
  el.className = 'notice show' + (error ? ' error' : '');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el.classList.remove('show'), 3800);
}

/* ---------- التنقل بين الشاشات ---------- */

const NAV_VIEWS = ['home', 'transfer', 'cards', 'profile'];

function showAuth() {
  $('shell').classList.add('hidden');
  $('authView').classList.remove('hidden');
  $('app').classList.remove('hidden');
  setAuthTab('login');
}

function showShell() {
  $('authView').classList.add('hidden');
  $('shell').classList.remove('hidden');
}

function showView(name) {
  $$('#shell .screen').forEach(el => el.classList.add('hidden'));
  const target = $(name + 'View');
  if (target) target.classList.remove('hidden');

  $$('#bottomNav button').forEach(btn => {
    btn.classList.toggle('on', btn.dataset.go === name || (name === 'history' && btn.dataset.go === 'profile'));
  });

  window.scrollTo({ top: 0 });

  if (name === 'home') loadHome();
  if (name === 'history') loadHistory();
  if (name === 'admin') loadAdminUsers(0);
  if (name === 'profile') loadProfileView();
}

document.addEventListener('click', event => {
  const go = event.target.closest('[data-go]');
  if (go) {
    if (!currentUser) return;
    showView(go.dataset.go);
    return;
  }
  if (event.target.closest('[data-back]')) {
    showView('home');
  }
});

/* ---------- التحقق من الصلاحيات والبيانات ---------- */

async function checkAdmin(userId) {
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Admin check:', error.message);
    return false;
  }
  return data?.role === 'admin';
}

async function loadProfile(user) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id,full_name,phone,email,status')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw error;

  return data || {
    id: user.id,
    full_name: user.user_metadata?.full_name || 'مستخدم RAFIQI BANK',
    phone: user.phone || '',
    email: user.email || '',
    status: 'active'
  };
}

let profile = null;

async function enterApp() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;

  currentUser = sessionData.session?.user ?? null;
  if (!currentUser) {
    showAuth();
    return;
  }

  try {
    profile = await loadProfile(currentUser);
  } catch (error) {
    console.error('Profile:', error);
    await supabase.auth.signOut();
    currentUser = null;
    showAuth();
    authMessage('تعذر تحميل بيانات الحساب، يرجى تسجيل الدخول مرة أخرى.', true);
    return;
  }

  if (profile.status === 'suspended') {
    await supabase.auth.signOut();
    currentUser = null;
    showAuth();
    authMessage('هذا الحساب موقوف. يرجى التواصل مع الإدارة.', true);
    return;
  }

  isAdmin = await checkAdmin(currentUser.id);
  $('adminOpen').hidden = !isAdmin;

  showShell();
  showView('home');
}

async function loadHome() {
  if (!currentUser) return;

  $('homeName').textContent = profile?.full_name || 'مستخدم RAFIQI BANK';
  await loadBalance();

  const { data, error } = await supabase
    .from('transactions')
    .select('transaction_type,amount,description,created_at')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false })
    .limit(3);

  const list = $('recentList');
  list.replaceChildren();

  if (error) {
    list.innerHTML = '<p class="empty"></p>';
    list.querySelector('p').textContent = 'تعذر تحميل العمليات.';
    return;
  }
  if (!data?.length) {
    list.innerHTML = '<p class="empty">لا توجد عمليات بعد</p>';
    return;
  }
  data.forEach(item => list.appendChild(txRow(item)));
}

async function loadBalance() {
  if (!currentUser) return;

  const { data, error } = await supabase
    .from('wallets')
    .select('balance')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  $('balance').textContent = error ? '—' : fmt(data?.balance);
}

async function loadProfileView() {
  if (!profile) return;
  $('profileName').textContent = profile.full_name || 'مستخدم RAFIQI BANK';
  $('profilePhone').textContent = profile.phone || profile.email || '';
}

/* ---------- عرض عملية واحدة ---------- */

const TYPE_LABEL = { deposit: 'إيداع', withdrawal: 'سحب', transfer: 'تحويل' };
const TYPE_ICON = {
  deposit: '<path d="M12 3v12m0 0l-5-5m5 5l5-5M4 21h16"/>',
  withdrawal: '<path d="M12 21V9m0 0l-5 5m5-5l5 5M4 3h16"/>',
  transfer: '<path d="M3 11l18-8-8 18-2-8-8-2z"/>'
};

function txRow(item) {
  const row = document.createElement('div');
  row.className = 'tx';

  const icon = document.createElement('span');
  icon.className = 'ai';
  icon.innerHTML = `<svg viewBox="0 0 24 24">${TYPE_ICON[item.transaction_type] || TYPE_ICON.transfer}</svg>`;

  const meta = document.createElement('div');
  meta.className = 'm';
  const title = document.createElement('b');
  title.textContent = item.description || TYPE_LABEL[item.transaction_type] || 'عملية';
  const date = document.createElement('small');
  date.textContent = new Date(item.created_at).toLocaleString('ar');
  meta.append(title, date);

  // اتجاه المبلغ معروف فقط للإيداع والسحب، أما التحويل فيظهر محايداً
  const amount = document.createElement('span');
  amount.className = 'amt';
  if (item.transaction_type === 'deposit') {
    amount.classList.add('in');
    amount.textContent = '+' + fmt(item.amount);
  } else if (item.transaction_type === 'withdrawal') {
    amount.classList.add('out');
    amount.textContent = '-' + fmt(item.amount);
  } else {
    amount.textContent = fmt(item.amount);
  }

  row.append(icon, meta, amount);
  return row;
}

/* ---------- السجل ---------- */

async function loadHistory() {
  if (!currentUser) return;

  const list = $('historyList');
  list.innerHTML = '<p class="empty">جارٍ التحميل...</p>';

  const { data, error } = await supabase
    .from('transactions')
    .select('transaction_type,amount,description,created_at')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    list.innerHTML = '<p class="empty"></p>';
    list.querySelector('p').textContent = 'تعذر تحميل السجل: ' + error.message;
    return;
  }

  historyRows = data || [];
  renderHistory();
}

function renderHistory() {
  const list = $('historyList');
  list.replaceChildren();

  const rows = historyFilter === 'all'
    ? historyRows
    : historyRows.filter(r => r.transaction_type === historyFilter);

  if (!rows.length) {
    list.innerHTML = '<p class="empty">لا توجد عمليات</p>';
    return;
  }
  rows.forEach(item => list.appendChild(txRow(item)));
}

$$('#historyFilters [data-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    historyFilter = btn.dataset.filter;
    $$('#historyFilters [data-filter]').forEach(b => b.classList.toggle('on', b === btn));
    renderHistory();
  });
});

/* ---------- الخدمات: تنفيذ تجريبي يُحسب على الرصيد ---------- */

const SERVICE_MAP = {
  transfer: { api: 'transfer', target: 'phone', note: 'note', done: 'تم تحويل المبلغ' },
  deposit: { api: 'deposit', note: 'agent', done: 'تم الإيداع' },
  withdraw: { api: 'withdraw', note: 'point', done: 'تم طلب السحب' },
  bill: { api: 'bill', target: 'bill', note: 'billType', done: 'تم دفع الفاتورة' }
};

function validAmount(text) {
  return /^\d+$/.test(text) && Number(text) > 0;
}

/* الخدمات التي تتطلب كلمة مرور الدخول قبل التنفيذ */
const PASSWORD_SERVICES = ['transfer', 'bill'];

/* كلمة المرور: تُطلب قبل التحويل أو دفع الفواتير، وتُتحقق من حساب المستخدم دون حفظها */
function askPassword() {
  return new Promise(resolve => {
    const modal = $('pwdModal');
    const input = $('pwdInput');
    input.value = '';
    modal.classList.remove('hidden');
    setTimeout(() => input.focus(), 50);

    const finish = value => {
      modal.classList.add('hidden');
      $('pwdOk').removeEventListener('click', onOk);
      $('pwdCancel').removeEventListener('click', onCancel);
      resolve(value);
    };
    const onOk = () => {
      if (!input.value) {
        toast('أدخل كلمة المرور.', true);
        return;
      }
      finish(input.value);
    };
    const onCancel = () => finish(null);

    $('pwdOk').addEventListener('click', onOk);
    $('pwdCancel').addEventListener('click', onCancel);
  });
}

async function verifyPassword(password) {
  const phone = currentUser.phone || profile?.phone || '';
  const credentials = currentUser.email
    ? { email: currentUser.email, password }
    : { phone, password };

  const { data, error } = await supabase.auth.signInWithPassword(credentials);
  return !error && data.user?.id === currentUser.id;
}

$$('form[data-service]').forEach(form => {
  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!currentUser) {
      toast('يجب تسجيل الدخول أولاً.', true);
      return;
    }

    const name = form.dataset.service;
    const spec = SERVICE_MAP[name];
    const get = field => {
      const el = form.elements[field];
      return el ? el.value.trim() : '';
    };

    const amountText = get('amount');
    if (!validAmount(amountText)) {
      toast('أدخل مبلغاً صحيحاً أكبر من صفر (أرقام فقط).', true);
      return;
    }

    const phone = get('phone');
    if (phone && !phone.startsWith('+')) {
      toast('أدخل الرقم بالصيغة الدولية، مثال: +222XXXXXXXX', true);
      return;
    }

    const noteValue = spec.note === 'billType'
      ? form.elements.billType?.value || ''
      : (spec.note ? get(spec.note) : '');

    const submit = form.querySelector('button[type="submit"]');
    // التحويل وشحن الهاتف ودفع الفواتير تتطلب كلمة مرور الدخول، والإيداع والسحب لا تتطلبها
    if (PASSWORD_SERVICES.includes(name)) {
      const password = await askPassword();
      if (!password) return;

      submit.disabled = true;
      const verified = await verifyPassword(password);
      if (!verified) {
        submit.disabled = false;
        toast('كلمة المرور غير صحيحة.', true);
        return;
      }
    }

    submit.disabled = true;

    const { data, error } = await supabase.rpc('demo_service', {
      p_service: spec.api,
      p_amount: Number(amountText),
      p_target: spec.target ? get(spec.target) || null : null,
      p_note: noteValue ? (spec.note === 'billType' ? 'فاتورة ' + noteValue : noteValue) : null
    });

    submit.disabled = false;

    if (error) {
      toast('تعذر تنفيذ العملية: ' + error.message, true);
      return;
    }

    const target = phone || get('agent') || get('point') || get('bill') || '';
    form.reset();
    showReceipt({
      title: name === 'transfer' ? 'النقل ناجح!' : 'العملية ناجحة!',
      target,
      amount: amountText,
      balance: data
    });
  });
});

/* إيصال العملية: يعرض رقم العملية والتاريخ من قاعدة البيانات */
async function showReceipt(info) {
  const { data: last } = await supabase
    .from('transactions')
    .select('reference,created_at')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  $('rcTitle').textContent = info.title;
  $('rcTarget').textContent = info.target || '—';
  $('rcAmount').textContent = fmt(info.amount) + ' أوقية';
  $('rcRef').textContent = last?.reference || '—';
  $('rcDate').textContent = new Date(last?.created_at || Date.now()).toLocaleString('ar');
  $('rcBalance').textContent = fmt(info.balance) + ' أوقية';
  $('receipt').classList.remove('hidden');
}

$('rcDone').addEventListener('click', () => {
  $('receipt').classList.add('hidden');
  showView('home');
});

$$('[data-card-note]').forEach(btn => {
  btn.addEventListener('click', () => toast('هذه الخدمة قيد التجهيز في النسخة التجريبية.'));
});

/* ---------- لوحة الإدارة ---------- */

let adminPage = 0;

async function loadAdminUsers(page = 0) {
  if (!isAdmin) return;

  adminPage = page;
  const container = $('adminUsers');
  container.innerHTML = '<p class="empty">جارٍ التحميل...</p>';

  const from = page * PAGE_SIZE;
  const { data: users, error } = await supabase
    .from('profiles')
    .select('id,full_name,phone,email,status,created_at')
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  if (error) {
    container.innerHTML = '<p class="empty"></p>';
    container.querySelector('p').textContent = 'تعذر التحميل: ' + error.message;
    return;
  }

  container.replaceChildren();
  if (!users?.length) {
    container.innerHTML = '<p class="empty">لا توجد حسابات.</p>';
    return;
  }

  const { data: wallets } = await supabase
    .from('wallets')
    .select('user_id,balance')
    .in('user_id', users.map(u => u.id));

  const balances = new Map((wallets || []).map(w => [w.user_id, w.balance]));

  users.forEach(user => {
    const card = document.createElement('div');
    card.className = 'menu-list';
    card.style.padding = '14px 16px';

    const name = document.createElement('b');
    name.textContent = user.full_name || 'بدون اسم';
    const contact = document.createElement('small');
    contact.className = 'muted';
    contact.textContent = (user.phone || user.email || '') + ' — الرصيد: ' + fmt(balances.get(user.id)) + ' أوقية';

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap';

    const add = document.createElement('button');
    add.className = 'primary';
    add.style.height = '40px';
    add.textContent = 'إضافة رصيد';
    add.addEventListener('click', () => adjustBalance(user.id, 'credit'));

    const sub = document.createElement('button');
    sub.className = 'secondary';
    sub.style.height = '40px';
    sub.textContent = 'خصم';
    sub.addEventListener('click', () => adjustBalance(user.id, 'debit'));

    const toggle = document.createElement('button');
    toggle.className = 'secondary';
    toggle.style.height = '40px';
    toggle.textContent = user.status === 'suspended' ? 'تفعيل' : 'إيقاف';
    toggle.addEventListener('click', () => toggleStatus(user.id));

    actions.append(add, sub, toggle);
    card.append(name, contact, actions);
    container.appendChild(card);
  });
}

$('refreshUsers').addEventListener('click', () => loadAdminUsers(adminPage));

$('adminOpen').addEventListener('click', () => showView('admin'));

async function adjustBalance(userId, operation) {
  const text = prompt(operation === 'credit' ? 'مبلغ الإضافة (أوقية):' : 'مبلغ الخصم (أوقية):');
  if (text === null) return;
  if (!validAmount(text.trim())) {
    toast('أدخل مبلغاً صحيحاً أكبر من صفر.', true);
    return;
  }

  const { data, error } = await supabase.rpc('admin_adjust_wallet', {
    p_user_id: userId,
    p_amount: Number(text.trim()),
    p_operation: operation
  });

  if (error) {
    toast('تعذر تعديل الرصيد: ' + error.message, true);
    return;
  }

  toast('تمت العملية. الرصيد الجديد: ' + fmt(data) + ' أوقية');
  loadAdminUsers(adminPage);
}

async function toggleStatus(userId) {
  if (userId === currentUser?.id) {
    toast('لا يمكنك إيقاف حسابك.', true);
    return;
  }

  const { data: current, error: readError } = await supabase
    .from('profiles')
    .select('status')
    .eq('id', userId)
    .maybeSingle();

  if (readError || !current) {
    toast('تعذر قراءة حالة الحساب.', true);
    return;
  }

  const next = current.status === 'suspended' ? 'active' : 'suspended';
  const { error } = await supabase.from('profiles').update({ status: next }).eq('id', userId);

  if (error) {
    toast('تعذر تحديث الحالة: ' + error.message, true);
    return;
  }
  toast('تم تحديث حالة الحساب.');
  loadAdminUsers(adminPage);
}

/* ---------- الحساب ---------- */

$('logoutBtn').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    toast('تعذر تسجيل الخروج: ' + error.message, true);
    return;
  }
  currentUser = null;
  profile = null;
  isAdmin = false;
  clearPending();
  $('loginForm').reset();
  $('registerForm').reset();
  $('otpForm').reset();
  showAuth();
});

$('supportBtn').addEventListener('click', openSupport);
$('helpTop').addEventListener('click', openSupport);

function openSupport() {
  window.open('https://wa.me/22248436080', '_blank', 'noopener');
}

$('notifBtn').addEventListener('click', () => toast('لا توجد إشعارات جديدة.'));

/* ---------- الدخول ---------- */

function setAuthTab(tab) {
  $('loginForm').classList.toggle('hidden', tab !== 'login');
  $('registerForm').classList.toggle('hidden', tab !== 'register');
  $('otpForm').classList.toggle('hidden', tab !== 'otp');
  $('authMessage').textContent = '';
}

$$('[data-tab]').forEach(btn => {
  btn.addEventListener('click', () => setAuthTab(btn.dataset.tab));
});

$('forgotPassword').addEventListener('click', () => {
  const text = encodeURIComponent('نسيت الرقم السري لحسابي في RAFIQI BANK');
  window.open('https://wa.me/22248436080?text=' + text, '_blank', 'noopener');
});

$('loginForm').addEventListener('submit', async event => {
  event.preventDefault();

  const value = $('loginId').value.trim();
  const password = $('loginPassword').value;
  const submit = event.submitter;
  submit.disabled = true;

  try {
    let credentials;

    if (value.includes('@')) {
      credentials = { email: value, password };
    } else if (value.startsWith('+')) {
      credentials = { phone: value, password };
    } else {
      // اسم المستخدم: نحوّله إلى البريد المرتبط به
      const { data: email, error: lookupError } = await supabase.rpc('get_login_email', { p_username: value });
      if (lookupError) throw lookupError;
      if (!email) throw new Error('اسم المستخدم غير موجود');
      credentials = { email, password };
    }

    const { data, error } = await supabase.auth.signInWithPassword(credentials);
    if (error) throw error;

    currentUser = data.user;
    const { error: logError } = await supabase
      .from('login_activity')
      .insert({ user_id: currentUser.id, event_type: 'login' });
    if (logError) console.warn('Login activity:', logError.message);

    $('loginPassword').value = '';
    await enterApp();
  } catch (error) {
    authMessage('تعذر تسجيل الدخول: ' + error.message, true);
  } finally {
    submit.disabled = false;
  }
});

$('registerForm').addEventListener('submit', async event => {
  event.preventDefault();

  const phone = $('regPhone').value.trim();
  const fullName = $('fullName').value.trim();
  const nationalId = $('nationalId').value.trim();
  const email = $('regEmail').value.trim();
  const password = $('regPassword').value;
  const submit = event.submitter;

  if (!phone.startsWith('+')) {
    authMessage('أدخل رقم الهاتف بالصيغة الدولية، مثال: +222XXXXXXXX', true);
    return;
  }
  if (password.length < 6) {
    authMessage('كلمة المرور يجب أن تكون 6 أحرف على الأقل.', true);
    return;
  }

  submit.disabled = true;
  const details = { full_name: fullName, national_id: nationalId, email, phone };

  try {
    const { data, error } = await supabase.auth.signUp({
      phone,
      password,
      options: { data: { full_name: fullName, email } }
    });
    if (error) throw error;

    if (data.session) {
      await saveProfile(data.user, details);
      clearPending();
      await enterApp();
      toast('تم إنشاء الحساب بنجاح.');
      return;
    }

    savePending({ phone, details });
    setAuthTab('otp');
    authMessage('تم إرسال رمز SMS إلى هاتفك.');
  } catch (error) {
    clearPending();
    authMessage('تعذر إنشاء الحساب: ' + error.message, true);
  } finally {
    submit.disabled = false;
  }
});

async function saveProfile(user, details) {
  if (!user) throw new Error('بيانات التسجيل غير مكتملة.');

  const { error } = await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      full_name: details.full_name,
      phone: details.phone,
      national_id: details.national_id,
      email: details.email,
      status: 'active'
    }, { onConflict: 'id' });

  if (error) throw error;
}

$('otpForm').addEventListener('submit', async event => {
  event.preventDefault();

  const token = $('otpCode').value.trim();
  if (!/^\d{4,8}$/.test(token) || !pending?.phone) {
    authMessage('أدخل رمز التحقق الصحيح، أو أعد إنشاء الحساب إذا انتهت الجلسة.', true);
    return;
  }

  const submit = event.submitter;
  submit.disabled = true;

  try {
    const { data, error } = await supabase.auth.verifyOtp({ phone: pending.phone, token, type: 'sms' });
    if (error) throw error;
    if (!data.user) throw new Error('لم يتم تأكيد الحساب.');

    await saveProfile(data.user, pending.details);
    clearPending();
    $('otpForm').reset();
    await enterApp();
    toast('تم إنشاء الحساب بنجاح.');
  } catch (error) {
    authMessage('تعذر تأكيد الرمز: ' + error.message, true);
  } finally {
    submit.disabled = false;
  }
});

$('backToRegister').addEventListener('click', () => {
  clearPending();
  setAuthTab('register');
});

/* ---------- شاشة البداية وتشغيل التطبيق ---------- */

async function runSplash() {
  const photo = $('splashPhoto');
  photo.addEventListener('error', () => photo.classList.add('hidden'));

  // الصورة تبقى واضحة طوال شاشة البداية، ثم يظهر مؤشر التحميل فوقها
  await wait(2600);
  $('loadingPhase').hidden = false;
  await wait(1500);
}

async function startApp() {
  $('app').classList.remove('hidden');

  try {
    if (pending) {
      showAuth();
      setAuthTab('otp');
      return;
    }
    await enterApp();
  } catch (error) {
    console.error('Startup:', error);
    showAuth();
    authMessage('تعذر تشغيل الحساب: ' + error.message, true);
  }
}

Promise.race([
  Promise.all([runSplash(), startApp()]),
  wait(10000)
]).finally(() => {
  $('splash').classList.add('hidden');
});
