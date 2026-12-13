create table if not exists public.phone_verification_tokens (
  token uuid primary key default gen_random_uuid(),
  email text not null,
  phone text not null,
  expires_at timestamptz not null
);

alter table public.phone_verification_tokens enable row level security;
revoke all on public.phone_verification_tokens from anon, authenticated;
grant select, insert, delete on public.phone_verification_tokens to service_role;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null,
  surname text not null,
  email text not null unique,
  phone text not null unique,
  gender text not null,
  role text not null default 'Student' check (role in ('Student', 'Course Rep', 'Lecturer')),
  requested_role text not null default 'Student' check (requested_role in ('Student', 'Course Rep', 'Lecturer')),
  status text not null default 'active' check (status in ('active', 'pending')),
  matric text,
  faculty text,
  department text,
  level text,
  title text,
  staff_id text,
  referral text,
  course_codes text[] not null default '{}',
  terms_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
grant update (first_name, surname, gender, faculty, department, level, title, staff_id, referral, course_codes)
  on public.profiles to authenticated;

drop policy if exists "Profiles are readable by owner" on public.profiles;
create policy "Profiles are readable by owner"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Profiles are editable by owner" on public.profiles;
create policy "Profiles are editable by owner"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  verification_token uuid;
  requested_role text;
  assigned_courses text[];
begin
  if coalesce(new.raw_user_meta_data ->> 'terms_accepted', 'false') <> 'true' then
    raise exception 'Terms must be accepted before account creation';
  end if;

  begin
    verification_token := (new.raw_user_meta_data ->> 'registration_token')::uuid;
  exception when invalid_text_representation then
    raise exception 'A valid WhatsApp verification is required to create an account';
  end;

  delete from public.phone_verification_tokens
  where token = verification_token
    and lower(email) = lower(new.email)
    and phone = new.raw_user_meta_data ->> 'phone'
    and expires_at > now()
  returning token into verification_token;

  if not found then
    raise exception 'A valid WhatsApp verification is required to create an account';
  end if;

  requested_role := coalesce(new.raw_user_meta_data ->> 'requested_role', 'Student');
  if requested_role not in ('Student', 'Course Rep', 'Lecturer') then
    raise exception 'Invalid requested account role';
  end if;

  select coalesce(array_agg(course_code), '{}'::text[])
  into assigned_courses
  from jsonb_array_elements_text(coalesce(new.raw_user_meta_data -> 'course_codes', '[]'::jsonb)) as item(course_code);

  insert into public.profiles (
    id, first_name, surname, email, phone, gender,
    role, requested_role, status, matric, faculty, department, level,
    title, staff_id, referral, course_codes
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'surname', ''),
    lower(new.email),
    new.raw_user_meta_data ->> 'phone',
    coalesce(new.raw_user_meta_data ->> 'gender', ''),
    'Student',
    requested_role,
    case when requested_role = 'Student' then 'active' else 'pending' end,
    nullif(new.raw_user_meta_data ->> 'matric', ''),
    nullif(new.raw_user_meta_data ->> 'faculty', ''),
    nullif(new.raw_user_meta_data ->> 'department', ''),
    nullif(new.raw_user_meta_data ->> 'level', ''),
    nullif(new.raw_user_meta_data ->> 'title', ''),
    nullif(new.raw_user_meta_data ->> 'staff_id', ''),
    nullif(new.raw_user_meta_data ->> 'referral', ''),
    assigned_courses
  );

  return new;
end;
$$;

revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();
