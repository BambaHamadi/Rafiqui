
/* إدارة المحافظ والأرصدة التجريبية */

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

/* إضافة أو خصم الرصيد */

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

  const confirmed = confirm(
    (operation === 'credit' ? 'إضافة' : 'خصم') +
    ' مبلغ ' + amount + ' MRU تجريبياً؟'
  );

  if (!confirmed) return;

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
