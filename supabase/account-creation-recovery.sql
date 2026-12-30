create or replace function public.ensure_my_profile()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  auth_user auth.users%rowtype;
  requested_role text;
  assigned_courses text[];
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  select *
  into auth_user
  from auth.users
  where id = auth.uid();

  if not found then
    raise exception 'Authenticated user not found';
  end if;

  requested_role := coalesce(auth_user.raw_user_meta_data ->> 'requested_role', 'Student');
  if requested_role not in ('Student', 'Course Rep', 'Lecturer') then
    requested_role := 'Student';
  end if;

  select coalesce(array_agg(course_code), '{}'::text[])
  into assigned_courses
  from jsonb_array_elements_text(
    coalesce(auth_user.raw_user_meta_data -> 'course_codes', '[]'::jsonb)
  ) as item(course_code);

  insert into public.profiles (
    id, first_name, surname, email, phone, phone_verified, gender,
    role, requested_role, status, matric, faculty, department, level,
    title, staff_id, referral, course_codes
  )
  values (
    auth_user.id,
    coalesce(auth_user.raw_user_meta_data ->> 'first_name', ''),
    coalesce(auth_user.raw_user_meta_data ->> 'surname', ''),
    lower(auth_user.email),
    nullif(auth_user.raw_user_meta_data ->> 'phone', ''),
    false,
    coalesce(auth_user.raw_user_meta_data ->> 'gender', ''),
    'Student',
    requested_role,
    case when requested_role = 'Student' then 'active' else 'pending' end,
    nullif(auth_user.raw_user_meta_data ->> 'matric', ''),
    nullif(auth_user.raw_user_meta_data ->> 'faculty', ''),
    nullif(auth_user.raw_user_meta_data ->> 'department', ''),
    nullif(auth_user.raw_user_meta_data ->> 'level', ''),
    nullif(auth_user.raw_user_meta_data ->> 'title', ''),
    nullif(auth_user.raw_user_meta_data ->> 'staff_id', ''),
    nullif(auth_user.raw_user_meta_data ->> 'referral', ''),
    assigned_courses
  )
  on conflict (id) do nothing;
end;
$$;

revoke all on function public.ensure_my_profile() from public, anon, authenticated;
grant execute on function public.ensure_my_profile() to authenticated;
