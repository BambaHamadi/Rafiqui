-- شغّل هذا الجزء مرة واحدة في Supabase SQL Editor.
-- يفترض أن جدول public.profiles موجود مسبقاً وأن عمود id مرتبط بـ auth.users(id).
alter table public.profiles add column if not exists national_id text;
alter table public.profiles add column if not exists email text;
alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
for select to authenticated using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
for insert to authenticated with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- ملاحظة: لا تضف سياسات عامة لقراءة الرقم الوطني. لا تستخدم service_role في المتصفح.
