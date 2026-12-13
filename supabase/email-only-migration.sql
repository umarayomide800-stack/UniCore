alter table public.profiles
  alter column phone drop not null;

alter table public.profiles
  drop constraint if exists profiles_phone_key;

alter table public.profiles
  add column if not exists phone_verified boolean not null default false;

create unique index if not exists profiles_verified_phone_unique
  on public.profiles (phone)
  where phone_verified;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text;
  assigned_courses text[];
begin
  if coalesce(new.raw_user_meta_data ->> 'terms_accepted', 'false') <> 'true' then
    raise exception 'Terms must be accepted before account creation';
  end if;

  requested_role := coalesce(new.raw_user_meta_data ->> 'requested_role', 'Student');
  if requested_role not in ('Student', 'Course Rep', 'Lecturer') then
    raise exception 'Invalid requested account role';
  end if;

  select coalesce(array_agg(course_code), '{}'::text[])
  into assigned_courses
  from jsonb_array_elements_text(coalesce(new.raw_user_meta_data -> 'course_codes', '[]'::jsonb)) as item(course_code);

  insert into public.profiles (
    id, first_name, surname, email, phone, phone_verified, gender,
    role, requested_role, status, matric, faculty, department, level,
    title, staff_id, referral, course_codes
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'surname', ''),
    lower(new.email),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    false,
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
