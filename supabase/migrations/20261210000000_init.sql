-- Mawid database: profiles, doctors, appointments, conversations, messages.
-- Every table has Row Level Security (RLS): people only see and change their own data.

create extension if not exists pgcrypto;

-- ---------- Profiles (one per signed-up user) ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'patient' check (role in ('patient', 'doctor')),
  lang text not null default 'fr' check (lang in ('fr', 'ar', 'en')),
  created_at timestamptz not null default now()
);

-- Create a profile automatically when someone signs up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, role, lang)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    case when new.raw_user_meta_data ->> 'role' = 'doctor' then 'doctor' else 'patient' end,
    case when new.raw_user_meta_data ->> 'lang' in ('fr', 'ar', 'en') then new.raw_user_meta_data ->> 'lang' else 'fr' end
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Doctors (the doctor's public listing + clinic settings) ----------
create table public.doctors (
  id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null,
  specialty text not null default '',
  clinic text not null default '',
  address text not null default '',
  timezone text not null default 'Africa/Algiers',
  start_time time not null default '09:00',
  end_time time not null default '17:00',
  slot_minutes int not null default 30 check (slot_minutes between 5 and 240),
  work_days int[] not null default '{0,1,2,3,4,6}', -- 0 = Sunday ... 6 = Saturday
  ai_auto_reply boolean not null default true,
  ai_notes text not null default '',
  verified boolean not null default false, -- set to true by you (the admin) in the Supabase dashboard
  created_at timestamptz not null default now()
);

-- ---------- Appointments ----------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  patient_name text not null,
  patient_phone text not null default '',
  reason text not null default '',
  day date not null,
  start_time time not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  booked_by text not null default 'patient' check (booked_by in ('patient', 'ai')),
  created_at timestamptz not null default now()
);
-- Two live appointments can never share the same doctor, day and time.
create unique index appointments_no_double_booking
  on public.appointments (doctor_id, day, start_time) where status <> 'cancelled';
create index appointments_patient on public.appointments (patient_id, day);

-- ---------- Conversations and messages (patient <-> clinic chat) ----------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  patient_name text not null default '',
  updated_at timestamptz not null default now(),
  unique (doctor_id, patient_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender text not null check (sender in ('patient', 'doctor', 'ai')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_conversation on public.messages (conversation_id, created_at);

create function public.touch_conversation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end $$;
create trigger on_message_inserted after insert on public.messages
  for each row execute function public.touch_conversation();

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.doctors enable row level security;
alter table public.appointments enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- Profiles: you see and edit only your own (role cannot be changed by the user).
create policy "own profile read" on public.profiles for select using (id = auth.uid());
create policy "own profile update" on public.profiles for update using (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, lang) on public.profiles to authenticated;

-- Doctors: signed-in users see verified doctors; a doctor sees and edits their own listing.
create policy "verified doctors are public" on public.doctors for select
  to authenticated using (verified or id = auth.uid());
create policy "doctor creates own listing" on public.doctors for insert to authenticated
  with check (
    id = auth.uid() and verified = false
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'doctor')
  );
create policy "doctor edits own listing" on public.doctors for update to authenticated
  using (id = auth.uid());
revoke update on public.doctors from authenticated, anon;
grant update (display_name, specialty, clinic, address, timezone, start_time, end_time,
  slot_minutes, work_days, ai_auto_reply, ai_notes) on public.doctors to authenticated;

-- Appointments: patients see their own, doctors see theirs.
create policy "patient reads own appointments" on public.appointments for select
  to authenticated using (patient_id = auth.uid());
create policy "doctor reads own appointments" on public.appointments for select
  to authenticated using (doctor_id = auth.uid());
create policy "patient books" on public.appointments for insert to authenticated
  with check (patient_id = auth.uid() and status = 'pending' and booked_by = 'patient');
-- Only the status column can be changed by users.
revoke update on public.appointments from authenticated, anon;
grant update (status) on public.appointments to authenticated;
create policy "patient cancels own" on public.appointments for update to authenticated
  using (patient_id = auth.uid()) with check (status = 'cancelled');
create policy "doctor sets status" on public.appointments for update to authenticated
  using (doctor_id = auth.uid());

-- Conversations
create policy "members read conversation" on public.conversations for select to authenticated
  using (patient_id = auth.uid() or doctor_id = auth.uid());
create policy "patient starts conversation" on public.conversations for insert to authenticated
  with check (patient_id = auth.uid());

-- Messages: members read; patients write as 'patient', doctors write as 'doctor'.
-- 'ai' messages are written only by the ai-reply Edge Function (service role).
create policy "members read messages" on public.messages for select to authenticated
  using (exists (select 1 from public.conversations c where c.id = conversation_id
    and (c.patient_id = auth.uid() or c.doctor_id = auth.uid())));
create policy "members send messages" on public.messages for insert to authenticated
  with check (exists (select 1 from public.conversations c where c.id = conversation_id
    and ((sender = 'patient' and c.patient_id = auth.uid())
      or (sender = 'doctor' and c.doctor_id = auth.uid()))));

-- Busy times of a doctor on a day, without revealing who booked them.
create function public.busy_times(p_doctor uuid, p_day date) returns setof time
language sql security definer stable set search_path = public as $$
  select start_time from public.appointments
  where doctor_id = p_doctor and day = p_day and status <> 'cancelled';
$$;
revoke execute on function public.busy_times(uuid, date) from anon;

-- Live updates in the app
alter publication supabase_realtime add table public.appointments, public.messages, public.conversations;
