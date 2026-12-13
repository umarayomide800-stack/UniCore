alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('Student', 'Course Rep', 'Lecturer', 'Admin'));

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (first_name, surname, gender, faculty, department, level, title, staff_id, referral, course_codes)
  on public.profiles to authenticated;

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'Admin'
      and status = 'active'
  );
$$;

revoke all on function public.is_active_admin() from public, anon, authenticated;
grant execute on function public.is_active_admin() to authenticated;

create or replace function public.admin_set_profile_role(p_profile_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_role text;
  active_admin_count integer;
begin
  if auth.uid() is null or not public.is_active_admin() then
    raise exception 'Only an active admin can change account roles';
  end if;

  if p_profile_id is null or p_role is null
    or p_role not in ('Student', 'Course Rep', 'Lecturer', 'Admin') then
    raise exception 'Invalid profile or account role';
  end if;

  if p_profile_id = auth.uid() and p_role <> 'Admin' then
    raise exception 'Use another admin to remove your admin access';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(730510601);

  select role
  into current_role
  from public.profiles
  where id = p_profile_id
  for update;

  if not found then
    raise exception 'Profile not found';
  end if;

  if current_role = 'Admin' and p_role <> 'Admin' then
    select count(*)
    into active_admin_count
    from public.profiles
    where role = 'Admin' and status = 'active';

    if active_admin_count <= 1 then
      raise exception 'The last active admin cannot be removed';
    end if;
  end if;

  update public.profiles
  set role = p_role, status = 'active'
  where id = p_profile_id;
end;
$$;

revoke all on function public.admin_set_profile_role(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_set_profile_role(uuid, text) to authenticated;

drop policy if exists "Admins can read all profiles" on public.profiles;
create policy "Admins can read all profiles"
  on public.profiles for select to authenticated
  using ((select public.is_active_admin()));

drop policy if exists "Profile read access guard" on public.profiles;
create policy "Profile read access guard"
  on public.profiles as restrictive for select to authenticated
  using ((select auth.uid()) = id or (select public.is_active_admin()));

drop policy if exists "Profiles are readable by owner" on public.profiles;
create policy "Profiles are readable by owner"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Profiles are editable by owner" on public.profiles;
create policy "Profiles are editable by owner"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Profile update access guard" on public.profiles;
create policy "Profile update access guard"
  on public.profiles as restrictive for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
