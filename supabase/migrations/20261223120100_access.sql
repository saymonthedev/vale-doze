-- Vale Doze · quem pode ver o quê
--
-- Leitura: RLS por grupo. Escrita: nenhuma tabela aceita INSERT, UPDATE ou DELETE do cliente.

-- ---------------------------------------------------------------------------
-- Funções de apoio às políticas
-- ---------------------------------------------------------------------------

create function private.my_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select group_id from public.group_members
  where user_id = (select auth.uid()) and left_at is null;
$$;

create function private.visible_profile_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid())
  union
  select other.user_id
  from public.group_members mine
  join public.group_members other on other.group_id = mine.group_id
  where mine.user_id = (select auth.uid()) and mine.left_at is null;
$$;

create function private.member_role(p_group_id uuid, p_user_id uuid)
returns public.group_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.group_members
  where group_id = p_group_id and user_id = p_user_id and left_at is null;
$$;

create function private.is_group_admin(p_group_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.member_role(p_group_id, p_user_id) in ('owner', 'admin'), false);
$$;

-- Tópicos do Realtime: group:<id> e match:<id>, só para membros do grupo.
create function private.can_access_topic(p_topic text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind text := split_part(p_topic, ':', 1);
  v_ref text := split_part(p_topic, ':', 2);
  v_group_id uuid;
begin
  if p_topic !~ '^(group|match):[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    return false;
  end if;

  if v_kind = 'group' then
    v_group_id := v_ref::uuid;
  else
    select group_id into v_group_id from public.matches where id = v_ref::uuid;
  end if;

  return private.member_role(v_group_id, (select auth.uid())) is not null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões de tabela
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;

grant select on
  public.profiles, public.user_presence, public.groups, public.group_members,
  public.group_invites, public.matches, public.match_teams, public.match_players,
  public.match_events
to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.user_presence enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.matches enable row level security;
alter table public.match_teams enable row level security;
alter table public.match_players enable row level security;
alter table public.match_events enable row level security;

create policy "Ver o próprio perfil e o de quem divide grupo" on public.profiles
  for select to authenticated
  using (id in (select private.visible_profile_ids()));

create policy "Ver a presença de quem divide grupo" on public.user_presence
  for select to authenticated
  using (user_id in (select private.visible_profile_ids()));

create policy "Ver os próprios grupos" on public.groups
  for select to authenticated
  using (id in (select private.my_group_ids()));

create policy "Ver participantes dos próprios grupos" on public.group_members
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy "Ver convites dos próprios grupos" on public.group_invites
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy "Ver partidas dos próprios grupos" on public.matches
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy "Ver duplas dos próprios grupos" on public.match_teams
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy "Ver jogadores das partidas dos próprios grupos" on public.match_players
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy "Ver eventos das partidas dos próprios grupos" on public.match_events
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

-- ---------------------------------------------------------------------------
-- Realtime: membros escutam e anunciam presença. Placar e avisos só o banco transmite.
-- ---------------------------------------------------------------------------

create policy "Membros escutam os canais do grupo" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and private.can_access_topic((select realtime.topic()))
  );

create policy "Membros anunciam presença no grupo e na mesa" on realtime.messages
  for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and private.can_access_topic((select realtime.topic()))
  );

-- ---------------------------------------------------------------------------
-- Fotos de grupos: avatars/groups/<id do grupo>/<arquivo>
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- O grupo a que o caminho pertence. Nulo quando o caminho não segue o padrão.
create function private.group_of_photo(p_path text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_path ~ '^groups/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[A-Za-z0-9_-]+\.(webp|jpg|png)$'
    then split_part(p_path, '/', 2)::uuid
  end;
$$;

create function private.can_write_group_photo(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    private.member_role(private.group_of_photo(p_path), (select auth.uid())) = 'owner', false);
$$;

-- Também libera a foto que sobrou de um grupo excluído: ninguém mais usa, e quem excluiu limpa.
create function private.can_clean_group_photo(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_write_group_photo(p_path)
    or (private.group_of_photo(p_path) is not null
      and not exists (select 1 from public.groups where id = private.group_of_photo(p_path)));
$$;

create policy "Ler as fotos dos grupos que lidero" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and private.can_clean_group_photo(name));

create policy "Enviar foto dos grupos que lidero" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and private.can_write_group_photo(name));

create policy "Apagar foto dos grupos que lidero" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and private.can_clean_group_photo(name));

-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.my_group_ids(),
  private.visible_profile_ids(),
  private.can_access_topic(text),
  private.can_write_group_photo(text),
  private.can_clean_group_photo(text)
to authenticated;
