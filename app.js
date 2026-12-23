import { supabase } from './supabase.js';

/* RAFIQI BANK */

// تسجيل ملف الخدمة (شرط لظهور زر التثبيت في المتصفح)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(error => {
      console.warn('Service worker:', error);
    });
  });
}

const $ = id => document.getElementById(id);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const fmt = n => Number(n || 0).toLocaleString('en-US');

const PENDING_KEY = 'rafiqi_pending_registration';
const PAGE_SIZE = 100;
const SPLASH_MAX_MS = 10000;

let currentUser = null;
let isAdmin = false;
let adminPage = 0;
let noticeTimer = null;

/* حالة التسجيل المعلّق (بين إرسال الرمز وتأكيده) */

function loadPending() {
  try {
    return JSON.parse(sessionStorage.getItem(PENDING_KEY));
  } catch {
    return null;
  }
}

function savePending(data) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('Pending storage:', error);
  }
}

function clearPending() {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* تجاهل */
  }
}

let pending = loadPending();

/* الرسائل */

function message(text, error = false) {
  const authView = $('authView');
  const authMessage = $('authMessage');
  const notice = $('notice');

  if (authMessage && authView && !authView.classList.contains('hidden')) {
    authMessage.textContent = text;
    authMessage.className = 'message ' + (error ? 'error' : 'success');
    return;
  }

  if (notice) {
    notice.textContent = text;
    notice.className = 'notice show' + (error ? ' error' : '');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => notice.classList.remove('show'), 4000);
    return;
  }

  alert(text);
}

/* إظهار وإخفاء الصفحات */

function hideAllViews() {
  document.body.classList.remove('auth-mode');

  ['authView', 'homeView', 'supportView', 'serviceView'].forEach(id => {
    $(id)?.classList.add('hidden');
  });
}

function resetAuthForms() {
  $('loginForm')?.classList.remove('hidden');
  $('registerForm')?.classList.add('hidden');
  $('otpForm')?.classList.add('hidden');

  document.querySelectorAll('[data-tab]').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === 'login');
  });

  if ($('authMessage')) $('authMessage').textContent = '';
}

function showOtpStep() {
  $('loginForm')?.classList.add('hidden');
  $('registerForm')?.classList.add('hidden');
  $('otpForm')?.classList.remove('hidden');

  document.querySelectorAll('[data-tab]').forEach(tab => {
    tab.classList.remove('active');
  });
}

function showAuth() {
  hideAllViews();
  resetAuthForms();
  $('authView')?.classList.remove('hidden');
  document.body.classList.add('auth-mode');
}

function showHomeView() {
  hideAllViews();
  $('homeView')?.classList.remove('hidden');
}

function showSupport() {
  hideAllViews();
  $('supportView')?.classList.remove('hidden');
}

/* التحقق من المدير */

async function checkAdmin(userId) {
  try {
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
  } catch (error) {
    console.error('Admin check:', error);
    return false;
  }
}

/* بيانات المستخدم */

async function loadProfile(user) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id,full_name,phone,email,status')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw error;

  if (data) return data;

  return {
    id: user.id,
    full_name: user.user_metadata?.full_name || 'مستخدم RAFIQI BANK',
    phone: user.phone || '',
    email: user.email || '',
    status: 'active'
  };
}

/* الصفحة الرئيسية */

async function showHome() {
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  if (sessionError) throw sessionError;

  currentUser = sessionData.session?.user ?? null;

  if (!currentUser) {
    showAuth();
    return;
  }

  let profile;

  try {
    profile = await loadProfile(currentUser);
  } catch (error) {
    console.error('Profile:', error);
    await supabase.auth.signOut();
    currentUser = null;
    showAuth();
    message('تعذر تحميل بيانات الحساب، يرجى تسجيل الدخول مرة أخرى.', true);
    return;
  }

  if (profile.status === 'suspended') {
    await supabase.auth.signOut();
    currentUser = null;
    showAuth();
    message('هذا الحساب موقوف. يرجى التواصل مع الإدارة.', true);
    return;
  }

  isAdmin = await checkAdmin(currentUser.id);

  $('profileName').textContent =
    profile.full_name || 'مستخدم RAFIQI BANK';

  $('profilePhone').textContent =
    profile.phone || currentUser.email || '';

  await loadBalance();

  showHomeView();

  if (isAdmin) {
    createAdminPanel();
    enterAdminMode();
  } else {
    setUserHomeVisible(true);
    $('adminButton')?.remove();
    $('adminPanel')?.remove();
  }
}

/* تحميل الرصيد */

async function loadBalance() {
  if (!currentUser) return;

  const { data, error } = await supabase
    .from('wallets')
    .select('balance,currency')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  if (error) {
    console.error('Wallet:', error.message);
    $('balance').textContent = '— MRU';
    return;
  }

  $('balance').textContent =
    fmt(data?.balance) + ' ' + (data?.currency || 'MRU');
}

/* إنشاء لوحة المدير */

function createAdminPanel() {
  if (!isAdmin) return;

  if (!$('adminButton')) {
    const button = document.createElement('button');
    button.id = 'adminButton';
    button.className = 'primary';
    button.textContent = 'لوحة الإدارة';
    button.style.margin = '15px 0';
    button.addEventListener('click', openAdmin);
    $('homeView')?.appendChild(button);
  }

  if (!$('adminPanel')) {
    const panel = document.createElement('section');
    panel.id = 'adminPanel';
    panel.className = 'panel hidden';
    panel.style.marginTop = '15px';

    panel.innerHTML = `
      <h2>لوحة إدارة RAFIQI BANK</h2>
      <p class="muted">إدارة الأعضاء والمحافظ التجريبية</p>
      <button id="adminBack" class="secondary">عرض محفظتي</button>
      <button id="refreshUsers" class="primary">تحديث القائمة</button>
      <div id="adminUsers" style="margin-top:15px"></div>
      <div id="adminPager" class="pager"></div>
    `;

    $('homeView')?.appendChild(panel);

    $('adminBack').addEventListener('click', exitAdminMode);

    $('refreshUsers').addEventListener('click', () =>
      loadAdminUsers(adminPage)
    );
  }
}

/* وضع المدير: لوحة الإدارة بدل الواجهة الشخصية */

const USER_HOME_PARTS = ['.balance-card', '.section-head', '.services', '.profile-panel'];

// الإخفاء يتم بالكود مباشرة (لا يعتمد على ملف CSS) حتى لا يتأثر بالتخزين المؤقت
function setUserHomeVisible(visible) {
  USER_HOME_PARTS.forEach(selector => {
    const el = document.querySelector('#homeView > ' + selector);
    if (el) el.style.display = visible ? '' : 'none';
  });
}

function enterAdminMode() {
  setUserHomeVisible(false);

  const button = $('adminButton');
  if (button) button.style.display = 'none';

  const panel = $('adminPanel');
  if (panel) {
    panel.classList.remove('hidden');
    panel.style.display = '';
  }

  loadAdminUsers(adminPage);
}

function exitAdminMode() {
  setUserHomeVisible(true);

  const panel = $('adminPanel');
  if (panel) panel.classList.add('hidden');

  const button = $('adminButton');
  if (button) {
    button.style.display = '';
    button.classList.remove('hidden');
  }
}

/* فتح لوحة المدير */

async function openAdmin() {
  if (!currentUser) return;

  isAdmin = await checkAdmin(currentUser.id);

  if (!isAdmin) {
    message('ليس لديك صلاحية دخول لوحة الإدارة.', true);
    return;
  }

  adminPage = 0;
  enterAdminMode();
}

/* تحميل الأعضاء والأرصدة (صفحة بصفحة) */

async function loadAdminUsers(page = 0) {
  if (!isAdmin) return;

  const container = $('adminUsers');
  if (!container) return;

  adminPage = page;
  container.textContent = 'جارٍ تحميل الأعضاء والأرصدة...';
  $('adminPager')?.replaceChildren();

  const from = page * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const { data: users, error } = await supabase
    .from('profiles')
    .select('id,full_name,phone,email,status,created_at')
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    container.textContent = 'تعذر تحميل الأعضاء: ' + error.message;
    return;
  }

  container.replaceChildren();

  if (!users?.length) {
    container.textContent =
      page === 0 ? 'لا توجد حسابات حتى الآن.' : 'لا توجد صفحات أخرى.';
    renderPager(page, false);
    return;
  }

  const ids = users.map(user => user.id);

  const { data: wallets, error: walletError } = await supabase
    .from('wallets')
    .select('user_id,balance,currency')
    .in('user_id', ids);

  if (walletError) {
    container.textContent = 'تعذر تحميل المحافظ: ' + walletError.message;
    return;
  }

  const walletMap = new Map(
    (wallets || []).map(wallet => [wallet.user_id, wallet])
  );

  users.forEach(profile => {
    const wallet = walletMap.get(profile.id);
    const balance = wallet?.balance ?? 0;
    const currency = wallet?.currency || 'MRU';

    const card = document.createElement('div');
    card.className = 'panel';
    card.style.margin = '12px 0';
    card.style.padding = '15px';

    const name = document.createElement('h3');
    name.textContent = profile.full_name || 'بدون اسم';

    const contact = document.createElement('p');
    contact.textContent = profile.phone || profile.email || '';

    const balanceText = document.createElement('h3');
    balanceText.textContent = 'الرصيد: ' + fmt(balance) + ' ' + currency;

    const status = document.createElement('p');
    status.textContent =
      profile.status === 'suspended' ? 'الحساب موقوف' : 'الحساب نشط';

    const credit = document.createElement('button');
    credit.className = 'primary';
    credit.textContent = 'إضافة رصيد تجريبي';
    credit.addEventListener('click', () =>
      adjustMemberBalance(profile.id, 'credit')
    );

    const debit = document.createElement('button');
    debit.className = 'secondary';
    debit.textContent = 'خصم رصيد تجريبي';
    debit.style.margin = '5px';
    debit.addEventListener('click', () =>
      adjustMemberBalance(profile.id, 'debit')
    );

    const historyButton = document.createElement('button');
    historyButton.className = 'secondary';
    historyButton.textContent = 'سجل العمليات';
    historyButton.style.margin = '5px';
    historyButton.addEventListener('click', () =>
      loadMemberHistory(profile.id, card)
    );

    const accountButton = document.createElement('button');
    accountButton.className = 'secondary';
    accountButton.textContent =
      profile.status === 'suspended' ? 'تفعيل الحساب' : 'إيقاف الحساب';
    accountButton.addEventListener('click', () =>
      updateUserStatus(profile.id)
    );

    card.append(
      name,
      contact,
      balanceText,
      status,
      credit,
      debit,
      historyButton,
      accountButton
    );

    container.appendChild(card);
  });

  renderPager(page, users.length === PAGE_SIZE);
}

function renderPager(page, hasNext) {
  const pager = $('adminPager');
  if (!pager) return;

  pager.replaceChildren();

  if (page > 0) {
    const prev = document.createElement('button');
    prev.className = 'secondary';
    prev.textContent = 'السابق';
    prev.addEventListener('click', () => loadAdminUsers(page - 1));
    pager.appendChild(prev);
  }

  if (hasNext) {
    const next = document.createElement('button');
    next.className = 'primary';
    next.textContent = 'التالي';
    next.addEventListener('click', () => loadAdminUsers(page + 1));
    pager.appendChild(next);
  }
}

/* إضافة أو خصم الرصيد التجريبي */

async function adjustMemberBalance(userId, operation) {
  if (!isAdmin || !currentUser) return;

  const amountText = prompt(
    operation === 'credit'
      ? 'أدخل مبلغ الإضافة التجريبية بالـ MRU:'
      : 'أدخل مبلغ الخصم التجريبي بالـ MRU:'
  );

  if (amountText === null) return;

  const trimmed = amountText.trim();

  // أعداد صحيحة فقط
  if (!/^\d+$/.test(trimmed) || Number(trimmed) <= 0) {
    message('أدخل مبلغاً صحيحاً أكبر من صفر (أرقام فقط).', true);
    return;
  }

  const amount = Number(trimmed);

  if (!confirm(
    (operation === 'credit' ? 'إضافة' : 'خصم') +
    ' مبلغ ' + fmt(amount) + ' MRU تجريبياً؟'
  )) return;

  const { data, error } = await supabase.rpc(
    'admin_adjust_wallet',
    {
      p_user_id: userId,
      p_amount: amount,
      p_operation: operation
    }
  );

  if (error) {
    message('تعذر تعديل الرصيد: ' + error.message, true);
    return;
  }

  const newBalance = Number(data);

  message(
    'تمت العملية بنجاح.' +
    (Number.isFinite(newBalance)
      ? ' الرصيد الجديد: ' + fmt(newBalance) + ' MRU'
      : '')
  );

  await loadAdminUsers(adminPage);

  if (currentUser?.id === userId) {
    await loadBalance();
  }
}

/* سجل عمليات العضو */

async function loadMemberHistory(userId, card) {
  const oldHistory = card.querySelector('.member-history');

  if (oldHistory) {
    oldHistory.remove();
    return;
  }

  const history = document.createElement('div');
  history.className = 'member-history';
  history.style.marginTop = '12px';
  history.textContent = 'جارٍ تحميل سجل العمليات...';

  card.appendChild(history);

  const { data, error } = await supabase
    .from('transactions')
    .select('transaction_type,amount,description,status,created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    history.textContent = 'تعذر تحميل السجل: ' + error.message;
    return;
  }

  history.replaceChildren();

  const heading = document.createElement('h4');
  heading.textContent = 'آخر العمليات';
  history.appendChild(heading);

  if (!data?.length) {
    history.append('لا توجد عمليات مسجلة.');
    return;
  }

  data.forEach(item => {
    const line = document.createElement('p');

    const type =
      item.transaction_type === 'admin_credit' ? 'إضافة رصيد' :
      item.transaction_type === 'admin_debit' ? 'خصم رصيد' :
      item.transaction_type || 'عملية';

    line.textContent =
      type + ' — ' +
      fmt(item.amount) +
      ' MRU — ' +
      (item.description || '') +
      ' — ' +
      new Date(item.created_at).toLocaleString('ar');

    history.appendChild(line);
  });
}

/* تفعيل أو إيقاف الحساب */

async function updateUserStatus(userId) {
  if (!isAdmin || !currentUser) return;

  if (userId === currentUser.id) {
    message('لا يمكنك إيقاف حساب المدير الذي تستخدمه.', true);
    return;
  }

  // نقرأ الحالة الحالية من قاعدة البيانات لتجنب قيمة قديمة
  const { data: current, error: readError } = await supabase
    .from('profiles')
    .select('status')
    .eq('id', userId)
    .maybeSingle();

  if (readError || !current) {
    message(
      'تعذر قراءة حالة الحساب: ' + (readError?.message || 'الحساب غير موجود'),
      true
    );
    return;
  }

  const newStatus = current.status === 'suspended' ? 'active' : 'suspended';

  const { error } = await supabase
    .from('profiles')
    .update({ status: newStatus })
    .eq('id', userId);

  if (error) {
    message('تعذر تعديل حالة الحساب: ' + error.message, true);
    return;
  }

  message('تم تحديث حالة الحساب.');
  await loadAdminUsers(adminPage);
}

/* تسجيل الدخول بالبريد الإلكتروني أو رقم الهاتف */

$('loginForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  const button = event.submitter;
  const loginValue = $('loginPhone').value.trim();
  const password = $('loginPassword').value;

  if (!loginValue || !password) {
    message('أدخل البريد الإلكتروني أو رقم الهاتف وكلمة المرور.', true);
    return;
  }

  const isEmail = loginValue.includes('@');
  const isPhone = loginValue.startsWith('+');

  if (button) button.disabled = true;

  try {
    let credentials;

    if (isEmail) {
      credentials = { email: loginValue, password };
    } else if (isPhone) {
      credentials = { phone: loginValue, password };
    } else {
      // اسم المستخدم: نحوّله إلى البريد المرتبط به ثم نسجّل الدخول به
      const { data: foundEmail, error: lookupError } = await supabase.rpc(
        'get_login_email',
        { p_username: loginValue }
      );

      if (lookupError) throw lookupError;
      if (!foundEmail) throw new Error('اسم المستخدم غير موجود');

      credentials = { email: foundEmail, password };
    }

    const { data, error } = await supabase.auth.signInWithPassword(credentials);

    if (error) throw error;

    currentUser = data.user;

    const { error: logError } = await supabase
      .from('login_activity')
      .insert({ user_id: currentUser.id, event_type: 'login' });

    if (logError) console.warn('Login activity:', logError.message);

    await showHome();

  } catch (error) {
    message('تعذر تسجيل الدخول: ' + error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
});

/* نسيت الرقم السري: يُحال إلى الدعم عبر واتساب */

$('forgotPassword')?.addEventListener('click', () => {
  const text = encodeURIComponent('نسيت الرقم السري لحسابي في RAFIQI BANK');
  window.open('https://wa.me/22248436080?text=' + text, '_blank', 'noopener');
});

/* تبويبات الدخول والتسجيل */

document.querySelectorAll('[data-tab]').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach(tab => {
      tab.classList.toggle('active', tab === button);
    });

    $('loginForm')?.classList.toggle(
      'hidden',
      button.dataset.tab !== 'login'
    );

    $('registerForm')?.classList.toggle(
      'hidden',
      button.dataset.tab !== 'register'
    );

    $('otpForm')?.classList.add('hidden');

    if ($('authMessage')) $('authMessage').textContent = '';
  });
});

/* إنشاء حساب جديد */

$('registerForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  const button = event.submitter;

  const phone = $('regPhone').value.trim();
  const fullName = $('fullName').value.trim();
  const nationalId = $('nationalId').value.trim();
  const password = $('regPassword').value;
  const email = $('regEmail').value.trim();

  if (!phone || !fullName || !nationalId || !password || !email) {
    message('يرجى إكمال جميع البيانات.', true);
    return;
  }

  if (!phone.startsWith('+')) {
    message('أدخل رقم الهاتف بالصيغة الدولية، مثال: +222XXXXXXXX', true);
    return;
  }

  if (password.length < 6) {
    message('كلمة المرور يجب أن تكون 6 أحرف على الأقل.', true);
    return;
  }

  if (button) button.disabled = true;

  try {
    const profile = {
      full_name: fullName,
      national_id: nationalId,
      email,
      phone
    };

    const { data, error } = await supabase.auth.signUp({
      phone,
      password,
      options: {
        data: {
          full_name: fullName,
          email
        }
      }
    });

    if (error) throw error;

    if (data.session) {
      await saveNewProfile(data.user, profile);
      clearPending();
      await showHome();
      message('تم إنشاء الحساب بنجاح.');
      return;
    }

    // ننتظر رمز SMS، ونحفظ البيانات مؤقتاً حتى لا تضيع عند إعادة تحميل الصفحة
    savePending({ phone, profile });
    showOtpStep();
    message('تم إرسال رمز SMS إلى هاتفك. أدخل الرمز لإكمال التسجيل.');

  } catch (error) {
    clearPending();
    message('تعذر إنشاء الحساب: ' + error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
});

/* حفظ ملف الحساب */

async function saveNewProfile(user, profile) {
  if (!user || !profile) {
    throw new Error('بيانات التسجيل غير مكتملة.');
  }

  const { error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: profile.full_name,
        phone: profile.phone,
        national_id: profile.national_id,
        email: profile.email,
        status: 'active'
      },
      { onConflict: 'id' }
    );

  if (error) throw error;
}

/* تأكيد رمز SMS */

$('otpForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  const button = event.submitter;
  const token = $('otpCode').value.trim();

  if (!/^\d{4,8}$/.test(token) || !pending?.phone) {
    message(
      'أدخل رمز التحقق الصحيح، أو أعد إنشاء الحساب إذا انتهت الجلسة.',
      true
    );
    return;
  }

  if (button) button.disabled = true;

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      phone: pending.phone,
      token,
      type: 'sms'
    });

    if (error) throw error;

    if (!data.user) {
      throw new Error('لم يتم تأكيد الحساب.');
    }

    await saveNewProfile(data.user, pending.profile);

    clearPending();
    pending = null;

    resetAuthForms();
    await showHome();
    message('تم إنشاء الحساب بنجاح.');

  } catch (error) {
    message('تعذر تأكيد الرمز: ' + error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
});

/* الرجوع إلى التسجيل */

$('backToRegister')?.addEventListener('click', () => {
  clearPending();
  pending = null;
  $('otpForm')?.classList.add('hidden');
  $('registerForm')?.classList.remove('hidden');
});

/* تسجيل الخروج */

$('logoutBtn')?.addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    message('تعذر تسجيل الخروج: ' + error.message, true);
    return;
  }

  currentUser = null;
  isAdmin = false;
  pending = null;
  clearPending();

  $('adminButton')?.remove();
  $('adminPanel')?.remove();

  $('loginForm')?.reset();
  $('registerForm')?.reset();
  $('otpForm')?.reset();

  showAuth();
  message('تم تسجيل الخروج.');
});

/* التنقل والدعم */

$('navHome')?.addEventListener('click', () => {
  if (currentUser) showHomeView();
  else showAuth();
});

$('navSupport')?.addEventListener('click', showSupport);

$('backHome')?.addEventListener('click', () => {
  if (currentUser) showHomeView();
  else showAuth();
});

$('helpTop')?.addEventListener('click', () => {
  window.open('https://wa.me/22248436080', '_blank', 'noopener');
});

/* الخدمات: شاشات تعمل بدون حفظ أي عملية أو تغيير للرصيد */

const SERVICE_FIELDS = {
  'تحويل الأموال': [
    { id: 'phone', label: 'رقم هاتف المستلم', type: 'tel', placeholder: '+222XXXXXXXX' },
    { id: 'amount', label: 'المبلغ (MRU)', kind: 'amount', placeholder: '0' },
    { id: 'note', label: 'ملاحظة (اختياري)', optional: true }
  ],
  'إيداع الأموال': [
    { id: 'amount', label: 'المبلغ (MRU)', kind: 'amount', placeholder: '0' },
    { id: 'agent', label: 'رقم الوكيل أو الحساب البنكي' }
  ],
  'سحب الأموال': [
    { id: 'amount', label: 'المبلغ (MRU)', kind: 'amount', placeholder: '0' },
    { id: 'point', label: 'نقطة السحب' }
  ],
  'تعبئة الرصيد': [
    { id: 'phone', label: 'رقم الهاتف المراد تعبئته', type: 'tel', placeholder: '+222XXXXXXXX' },
    { id: 'amount', label: 'المبلغ (MRU)', kind: 'amount', placeholder: '0' }
  ],
  'دفع الفواتير': [
    { id: 'bill', label: 'رقم الفاتورة' },
    { id: 'amount', label: 'المبلغ (MRU)', kind: 'amount', placeholder: '0' }
  ],
  'الدفع للتجار': [
    { id: 'merchant', label: 'رقم التاجر' },
    { id: 'amount', label: 'المبلغ (MRU)', kind: 'amount', placeholder: '0' }
  ],
  'الدفع QR': [
    { id: 'code', label: 'نص رمز QR' },
    { id: 'amount', label: 'المبلغ (MRU)', kind: 'amount', placeholder: '0' }
  ],
  'طلب الأموال': [
    { id: 'phone', label: 'رقم الهاتف المطلوب منه', type: 'tel', placeholder: '+222XXXXXXXX' },
    { id: 'amount', label: 'المبلغ (MRU)', kind: 'amount', placeholder: '0' }
  ]
};

// ربط كل خدمة بدالة قاعدة البيانات: الحقل الذي يُرسل كهدف وحقل الملاحظة
const SERVICE_API = {
  'تحويل الأموال': { api: 'transfer', target: 'phone', note: 'note' },
  'إيداع الأموال': { api: 'deposit', note: 'agent' },
  'سحب الأموال': { api: 'withdraw', note: 'point' },
  'تعبئة الرصيد': { api: 'topup', target: 'phone' },
  'دفع الفواتير': { api: 'bill', target: 'bill' },
  'الدفع للتجار': { api: 'merchant', target: 'merchant' },
  'الدفع QR': { api: 'qr', target: 'code' },
  'طلب الأموال': { api: 'request', target: 'phone' }
};

function showServiceView() {
  hideAllViews();
  $('serviceView')?.classList.remove('hidden');
}

function validateService(fields, form) {
  for (const field of fields) {
    const value = form.elements[field.id].value.trim();

    if (!value) {
      if (field.optional) continue;
      return 'يرجى إدخال: ' + field.label;
    }

    if (field.type === 'tel' && !value.startsWith('+')) {
      return 'أدخل الرقم بالصيغة الدولية، مثال: +222XXXXXXXX';
    }

    if (field.kind === 'amount' && (!/^\d+$/.test(value) || Number(value) <= 0)) {
      return 'أدخل مبلغاً صحيحاً أكبر من صفر (أرقام فقط).';
    }
  }

  return '';
}

function openService(name) {
  if (name === 'سجل العمليات') {
    openHistory();
    return;
  }

  const fields = SERVICE_FIELDS[name];
  if (!fields) return;

  $('serviceTitle').textContent = name;

  const body = $('serviceBody');
  body.replaceChildren();

  const form = document.createElement('form');
  form.className = 'form';

  fields.forEach(field => {
    const label = document.createElement('label');
    label.textContent = field.label;

    const input = document.createElement('input');
    input.name = field.id;
    input.type = field.type || 'text';
    input.placeholder = field.placeholder || '';
    input.required = !field.optional;

    if (field.kind === 'amount') input.inputMode = 'numeric';
    if (field.type === 'tel') input.inputMode = 'tel';

    label.appendChild(input);
    form.appendChild(label);
  });

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'primary';
  submit.textContent = 'تنفيذ (تجريبي)';
  form.appendChild(submit);

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!currentUser) {
      message('يجب تسجيل الدخول أولاً.', true);
      return;
    }

    const error = validateService(fields, form);
    if (error) {
      message(error, true);
      return;
    }

    const spec = SERVICE_API[name];
    const valueOf = id => (id ? (form.elements[id]?.value || '').trim() : '');

    const noteField = spec.note ? fields.find(f => f.id === spec.note) : null;
    const noteText = noteField && valueOf(noteField.id)
      ? noteField.label + ': ' + valueOf(noteField.id)
      : null;

    submit.disabled = true;

    const { data, error: rpcError } = await supabase.rpc('demo_service', {
      p_service: spec.api,
      p_amount: Number(valueOf('amount')),
      p_target: spec.target ? valueOf(spec.target) : null,
      p_note: noteText
    });

    submit.disabled = false;

    if (rpcError) {
      message('تعذر تنفيذ ' + name + ': ' + rpcError.message, true);
      return;
    }

    form.reset();
    await loadBalance();

    if (spec.api === 'request') {
      message('تم إرسال طلب الأموال. الرصيد لم يتغير.');
    } else {
      message('تم تنفيذ ' + name + '. الرصيد الجديد: ' + fmt(data) + ' MRU');
    }
  });

  const note = document.createElement('p');
  note.className = 'tiny muted';
  note.textContent = 'عملية تجريبية: تُحسب على رصيد تجريبي وتُسجَّل في سجل العمليات.';

  body.append(form, note);
  showServiceView();
}

async function openHistory() {
  $('serviceTitle').textContent = 'سجل العمليات';

  const body = $('serviceBody');
  body.replaceChildren();
  showServiceView();

  if (!currentUser) return;

  body.textContent = 'جارٍ تحميل السجل...';

  const { data, error } = await supabase
    .from('transactions')
    .select('transaction_type,amount,description,status,created_at')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false })
    .limit(50);

  body.replaceChildren();

  if (error) {
    body.textContent = 'تعذر تحميل السجل: ' + error.message;
    return;
  }

  if (!data?.length) {
    body.textContent = 'لا توجد عمليات مسجلة بعد.';
    return;
  }

  data.forEach(item => {
    const line = document.createElement('p');
    line.textContent =
      (item.description || item.transaction_type || 'عملية') +
      ' — ' + fmt(item.amount) + ' MRU — ' +
      new Date(item.created_at).toLocaleString('ar');
    body.appendChild(line);
  });
}

document.querySelectorAll('[data-service]').forEach(button => {
  button.addEventListener('click', () => openService(button.dataset.service));
});

$('serviceBack')?.addEventListener('click', () => {
  if (currentUser) showHomeView();
  else showAuth();
});

/* شاشة البداية: 3 ثوانٍ للصورة ثم شاشة التحميل حتى 5.2 ثانية */

function runSplash() {
  const photo = $('splashPhoto');
  const loading = $('loadingPhase');

  // إذا فشلت الصورة نُخفيها ونُبقي اسم البنك فقط
  photo?.addEventListener('error', () => photo.classList.add('hidden'));

  return wait(3000)
    .then(() => {
      if (photo) photo.style.opacity = '0';
      return wait(700);
    })
    .then(() => {
      if (photo) photo.classList.add('hidden');
      if (loading) loading.hidden = false;
      return wait(1500);
    });
}

/* تشغيل التطبيق واستعادة الجلسة */

async function startApp() {
  $('app')?.classList.remove('hidden');

  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    if (data.session?.user) {
      await showHome();
    } else {
      showAuth();
      if (pending) showOtpStep();
    }

  } catch (error) {
    console.error('Startup error:', error);
    showAuth();
    message('تعذر تشغيل الحساب: ' + error.message, true);
  }
}

function hideSplash() {
  $('splash')?.classList.add('hidden');
}

// ينتظر انتهاء شاشة البداية وتشغيل التطبيق معاً، مع حد أقصى للأمان
Promise.race([
  Promise.all([runSplash(), startApp()]),
  wait(SPLASH_MAX_MS)
]).finally(hideSplash);

/* RAFIQI BANK - شاشة البداية والانتقال */

async function runSplash() {
  const photo = $('splashPhoto');
  const loading = $('loadingPhase');

  // انتظار تحميل الصورة قبل بدء العرض
  if (photo && !photo.complete) {
    await Promise.race([
      new Promise(resolve => {
        photo.addEventListener('load', resolve, { once: true });
        photo.addEventListener('error', resolve, { once: true });
      }),
      wait(2000)
    ]);
  }

  // عرض صورة الترحيب
  await wait(2500);

  // إظهار شعار ومرحلة التحميل
  if (loading) loading.hidden = false;

  await wait(1800);
}

/* تشغيل التطبيق */

async function startApp() {
  $('app')?.classList.remove('hidden');

  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    if (data.session?.user) {
      await showHome();
    } else {
      showAuth();
      if (pending) showOtpStep();
    }

  } catch (error) {
    console.error('Startup error:', error);
    showAuth();
    message('تعذر تشغيل الحساب: ' + error.message, true);
  }
}

/* إغلاق شاشة البداية */

async function hideSplash() {
  const splash = $('splash');

  if (!splash) return;

  splash.classList.add('fade-out');

  await wait(450);

  splash.classList.add('hidden');
}

/* بدء RAFIQI BANK */

async function initializeApp() {
  try {
    await Promise.race([
      Promise.all([
        runSplash(),
        startApp()
      ]),
      wait(SPLASH_MAX_MS)
    ]);
  } finally {
    await hideSplash();
  }
}

initializeApp();
