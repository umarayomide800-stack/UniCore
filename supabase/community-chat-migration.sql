create table if not exists public.community_messages (
  id uuid primary key default gen_random_uuid(),
  room_id text not null check (room_id in (
    'csc-301-general',
    'csc-301-questions',
    '300-level-announcements',
    'csc-301-study-room',
    'project-collaborators'
  )),
  author_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null,
  author_initials text not null,
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists community_messages_room_created_idx
  on public.community_messages (room_id, created_at);

alter table public.community_messages enable row level security;
revoke all on public.community_messages from public, anon, authenticated;
grant select, insert on public.community_messages to authenticated;

drop policy if exists "Authenticated users can read community messages" on public.community_messages;
create policy "Authenticated users can read community messages"
  on public.community_messages for select to authenticated
  using ((select auth.uid()) is not null);

drop policy if exists "Users can send their own community messages" on public.community_messages;
create policy "Users can send their own community messages"
  on public.community_messages for insert to authenticated
  with check ((select auth.uid()) = author_id);

create or replace function public.set_community_message_author()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.author_id is distinct from (select auth.uid()) then
    raise exception 'Community messages must be sent by the signed-in user';
  end if;

  select
    coalesce(
      nullif(pg_catalog.btrim(profile.first_name || ' ' || profile.surname), ''),
      profile.email
    ),
    coalesce(
      nullif(pg_catalog.upper(
        pg_catalog.left(coalesce(profile.first_name, ''), 1)
        || pg_catalog.left(coalesce(profile.surname, ''), 1)
      ), ''),
      'U'
    )
  into new.author_name, new.author_initials
  from public.profiles as profile
  where profile.id = new.author_id;

  if new.author_name is null then
    raise exception 'A UniCore profile is required to send community messages';
  end if;

  return new;
end;
$$;

revoke all on function public.set_community_message_author() from public, anon, authenticated;

drop trigger if exists set_community_message_author on public.community_messages;
create trigger set_community_message_author
  before insert on public.community_messages
  for each row execute procedure public.set_community_message_author();

drop policy if exists "Authenticated users can receive realtime messages" on realtime.messages;
create policy "Authenticated users can receive realtime messages"
  on realtime.messages for select to authenticated
  using ((select auth.uid()) is not null and (select realtime.topic()) like 'voice:%');

drop policy if exists "Authenticated users can send realtime messages" on realtime.messages;
create policy "Authenticated users can send realtime messages"
  on realtime.messages for insert to authenticated
  with check ((select auth.uid()) is not null and (select realtime.topic()) like 'voice:%');

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'community_messages'
  ) then
    alter publication supabase_realtime add table public.community_messages;
  end if;
end;
$$;
