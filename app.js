
import { supabase } from './supabase.js';

/* RAFIQI BANK - النسخة الكاملة */

const $ = id => document.getElementById(id);

let currentUser = null;
let currentProfile = null;
let isAdmin = false;
let pendingPhone = '';
let pendingProfile = null;

/* الرسائل */

function message(text, error = false) {
  const authMessage = $('authMessage');
  const notice = $('notice');

  if (authMessage && $('authView') &&
      !$('authView').classList.contains('hidden')) {
    authMessage.textContent = text;
    authMessage.style.color = error ? '#ff7777' : '#27b879';
  } else if (notice) {
    notice.textContent = text;
    notice.classList.add('show');
    notice.style.color = error ? '#ff7777' : '#ffffff';
    setTimeout(() => notice.classList.remove('show'), 4000);
  } else {
    alert(text);
  }
}

/* إظهار وإخفاء الصفحات */

function hideAllViews() {
  ['authView', 'homeView', 'supportView'].forEach(id => {
    $(id)?.classList.add('hidden');
  });
}

function showAuth() {
  hideAllViews();
  $('authView')?.classList.remove('hidden');
  $('app')?.classList.remove('hidden');
  $('splash')?.style.setProperty('display', 'none');
}

function showSupport() {
  hideAllViews();
  $('supportView')?.classList.remove('hidden');
}

function showHomeView() {
  hideAllViews();
  $('homeView')?.classList.remove('hidden');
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
    console.error(error);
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

  currentUser = sessionData.session?.user;

  if (!currentUser) {
    showAuth();
    return;
  }

  try {
    currentProfile = await loadProfile(currentUser);
  } catch (error) {
    console.error('Profile:', error);
    message('تعذر تحميل بيانات الحساب: ' + error.message, true);
    showAuth();
    return;
  }

  if (currentProfile.status === 'suspended') {
    await supabase.auth.signOut();
    currentUser = null;
    message('هذا الحساب موقوف. يرجى التواصل مع الإدارة.', true);
    showAuth();
    return;
  }

  isAdmin = await checkAdmin(currentUser.id);

  $('profileName').textContent =
    currentProfile.full_name || 'مستخدم RAFIQI BANK';

  $('profilePhone').textContent =
    currentProfile.phone || currentUser.email || '';

  await loadBalance();

  showHomeView();

  if (isAdmin) {
    createAdminPanel();
  } else {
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

  const amount = Number(data?.balance || 0);
  const currency = data?.currency || 'MRU';

  $('balance').textContent =
    amount.toLocaleString('ar') + ' ' + currency;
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
      <button id="adminBack" class="secondary">العودة للرئيسية</button>
      <button id="refreshUsers" class="primary">تحديث القائمة</button>
      <div id="adminUsers" style="margin-top:15px"></div>
    `;

    $('homeView')?.appendChild(panel);

    $('adminBack').addEventListener('click', () => {
      panel.classList.add('hidden');
      $('adminButton')?.classList.remove('hidden');
    });

    $('refreshUsers').addEventListener('click', loadAdminUsers);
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

  $('adminButton')?.classList.add('hidden');
  $('adminPanel')?.classList.remove('hidden');

  await loadAdminUsers();
}

/* تحميل الأعضاء والأرصدة */

async function loadAdminUsers() {
  if (!isAdmin) return;

  const container = $('adminUsers');
  if (!container) return;

  container.textContent = 'جارٍ تحميل الأعضاء والأرصدة...';

  const { data: users, error } = await supabase
    .from('profiles')
    .select('id,full_name,phone,email,status,created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    container.textContent = 'تعذر تحميل الأعضاء: ' + error.message;
    return;
  }

  container.replaceChildren();

  if (!users?.length) {
    container.textContent = 'لا توجد حسابات حتى الآن.';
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
    const balance = Number(wallet?.balance || 0);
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
    balanceText.textContent =
      'الرصيد: ' + balance.toLocaleString('ar') + ' ' + currency;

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
      updateUserStatus(profile.id, profile.status)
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

  const amount = Number(amountText.trim());

  if (!Number.isFinite(amount) || amount <= 0) {
    message('أدخل مبلغاً صحيحاً أكبر من صفر.', true);
    return;
  }

  if (!confirm(
    (operation === 'credit' ? 'إضافة' : 'خصم') +
    ' مبلغ ' + amount + ' MRU تجريبياً؟'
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

  message(
    'تمت العملية بنجاح. الرصيد الجديد: ' +
    Number(data).toLocaleString('ar') + ' MRU'
  );

  await loadAdminUsers();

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
    .select('transaction_type,amount,description,status,created_at,performed_by')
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
      Number(item.amount).toLocaleString('ar') +
      ' MRU — ' +
      (item.description || '') +
      ' — ' +
      new Date(item.created_at).toLocaleString('ar');

    history.appendChild(line);
  });
}

/* تفعيل أو إيقاف الحساب */

async function updateUserStatus(userId, oldStatus) {
  if (!isAdmin || !currentUser) return;

  if (userId === currentUser.id) {
    message('لا يمكنك إيقاف حساب المدير الذي تستخدمه.', true);
    return;
  }

  const newStatus =
    oldStatus === 'suspended' ? 'active' : 'suspended';

  const { error } = await supabase
    .from('profiles')
    .update({ status: newStatus })
    .eq('id', userId);

  if (error) {
    message('تعذر تعديل حالة الحساب: ' + error.message, true);
    return;
  }

  message('تم تحديث حالة الحساب.');
  await loadAdminUsers();
}

/* تسجيل الدخول بالبريد أو الهاتف */

$('loginForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  const button = event.submitter;
  const loginValue = $('loginPhone').value.trim();
  const password = $('loginPassword').value;

  if (!loginValue || !password) {
    message('أدخل البريد الإلكتروني أو الهاتف وكلمة المرور.', true);
    return;
  }

  if (button) button.disabled = true;

  try {
    let result;

    if (loginValue.includes('@')) {
      result = await supabase.auth.signInWithPassword({
        email: loginValue,
        password
      });
    } else {
      result = await supabase.auth.signInWithPassword({
        phone: loginValue,
        password
      });
    }

    if (result.error) throw result.error;

    currentUser = result.data.user;

    await supabase.from('login_activity').insert({
      user_id: currentUser.id,
      event_type: 'login'
    });

    await showHome();

  } catch (error) {
    message('تعذر تسجيل الدخول: ' + error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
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
    pendingPhone = phone;

    pendingProfile = {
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
      await saveNewProfile(data.user);
      await showHome();
      return;
    }

    $('registerForm').classList.add('hidden');
    $('otpForm').classList.remove('hidden');

    message('تم إرسال طلب التسجيل. أدخل رمز SMS الذي وصلك.');

  } catch (error) {
    pendingProfile = null;
    message('تعذر إنشاء الحساب: ' + error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
});

/* حفظ ملف الحساب */

async function saveNewProfile(user) {
  if (!user || !pendingProfile) return;

  const profileData = {
    id: user.id,
    full_name: pendingProfile.full_name,
    phone: pendingProfile.phone,
    national_id: pendingProfile.national_id,
    email: pendingProfile.email,
    status: 'active'
  };

  const { error } = await supabase
    .from('profiles')
    .upsert(profileData, { onConflict: 'id' });

  if (error) throw error;

  pendingProfile = null;
}

/* تأكيد رمز SMS */

$('otpForm')?.addEventListener('submit', async event => {
  event.preventDefault();

  const button = event.submitter;
  const token = $('otpCode').value.trim();

  if (!token || !pendingPhone) {
    message('أدخل رمز التحقق الصحيح.', true);
    return;
  }

  if (button) button.disabled = true;

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      phone: pendingPhone,
      token,
      type: 'sms'
    });

    if (error) throw error;

    if (!data.user) {
      throw new Error('لم يتم تأكيد الحساب.');
    }

    await saveNewProfile(data.user);

    pendingPhone = '';

    message('تم إنشاء الحساب بنجاح.');

    await showHome();

  } catch (error) {
    message('تعذر تأكيد الرمز: ' + error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
});

/* الرجوع إلى التسجيل */

$('backToRegister')?.addEventListener('click', () => {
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
  currentProfile = null;
  isAdmin = false;
  pendingProfile = null;
  pendingPhone = '';

  $('adminButton')?.remove();
  $('adminPanel')?.remove();

  $('loginForm')?.reset();
  $('registerForm')?.reset();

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
  window.open('https://wa.me/22248436080', '_blank');
});

/* الخدمات التجريبية */

document.querySelectorAll('[data-service]').forEach(button => {
  button.addEventListener('click', () => {
    const service = button.dataset.service;

    message(
      'خدمة ' + service +
      ' ضمن النسخة التجريبية. لا يتم تنفيذ معاملات مالية حقيقية.'
    );
  });
});

/* تشغيل التطبيق واستعادة الجلسة */

async function startApp() {
  const app = $('app');
  const splash = $('splash');

  try {
    app?.classList.remove('hidden');

    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    if (data.session?.user) {
      await showHome();
    } else {
      showAuth();
    }

  } catch (error) {
    console.error('Startup error:', error);
    showAuth();
    message('تعذر تشغيل الحساب: ' + error.message, true);
  } finally {
    if (splash) splash.style.display = 'none';
  }
}

startApp();
