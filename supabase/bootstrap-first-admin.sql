do $$
declare
  target_email text := lower('replace-with-confirmed-admin-email@example.com');
  updated_profiles integer;
begin
  update public.profiles as profile
  set role = 'Admin', status = 'active'
  from auth.users as auth_user
  where profile.id = auth_user.id
    and lower(profile.email) = target_email
    and auth_user.email_confirmed_at is not null;

  get diagnostics updated_profiles = row_count;
  if updated_profiles <> 1 then
    raise exception 'Expected one confirmed profile for %, updated %; check the email and confirmation status',
      target_email, updated_profiles;
  end if;
end;
$$;
