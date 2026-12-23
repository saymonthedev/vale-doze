-- Vale Doze · presença, grupos e convites

-- ---------------------------------------------------------------------------
-- Apoio
-- ---------------------------------------------------------------------------

create function private.random_code(p_length integer)
returns text
language sql
volatile
set search_path = ''
as $$
  -- 32 símbolos sem os que confundem na leitura (0, O, 1, I).
  select string_agg(
    substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(r.bytes, i) & 31) + 1, 1), '' order by i)
  from (select extensions.gen_random_bytes(p_length) as bytes) r,
       generate_series(0, p_length - 1) as i;
$$;

create function private.slugify(p_text text)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(
      btrim(left(regexp_replace(lower(extensions.unaccent(p_text)), '[^a-z0-9]+', '-', 'g'), 24), '-'),
      ''),
    'grupo');
$$;

create function private.notify_group(p_group_id uuid, p_event text, p_payload jsonb)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select realtime.send(p_payload, p_event, 'group:' || p_group_id::text, true);
$$;

-- ---------------------------------------------------------------------------
-- Presença
-- ---------------------------------------------------------------------------
-- A tela usa o Realtime Presence, que é instantâneo. O batimento abaixo é o que o backend
-- consegue verificar antes de deixar alguém assumir a marcação de quem caiu.

create function private.is_online(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_presence
    where user_id = p_user_id and online and last_seen_at > now() - interval '90 seconds'
  );
$$;

create function public.heartbeat()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.user_presence (user_id, online, last_seen_at)
  select id, true, now() from public.profiles where id = (select auth.uid())
  on conflict (user_id) do update set online = true, last_seen_at = now();
$$;

create function public.go_offline()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.user_presence set online = false, last_seen_at = now()
  where user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Grupos
-- ---------------------------------------------------------------------------

create function private.require_role(p_group_id uuid, p_user_id uuid, p_roles public.group_role[])
returns public.group_role
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.group_role := private.member_role(p_group_id, p_user_id);
begin
  if v_role is null then
    raise exception 'Grupo não encontrado.' using errcode = 'PT404', hint = 'group_not_found';
  end if;
  if v_role <> all (p_roles) then
    raise exception '%', case when p_roles = array['owner']::public.group_role[]
        then 'Só o líder do grupo pode fazer isso.'
        else 'Só o líder e os admins do grupo podem fazer isso.' end
      using errcode = '42501', hint = 'not_allowed';
  end if;
  return v_role;
end;
$$;

create function private.assert_free_to_leave(p_group_id uuid, p_user_id uuid, p_message text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.matches m
    where m.group_id = p_group_id and m.status = 'in_progress'
      and (m.leader_id = p_user_id
        or exists (select 1 from public.match_players p
                   where p.match_id = m.id and p.user_id = p_user_id))
  ) then
    raise exception '%', p_message using errcode = 'P0001', hint = 'live_match';
  end if;
end;
$$;

create function private.new_invite(p_group_id uuid, p_user_id uuid, p_expires_at timestamptz)
returns public.group_invites
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_invite public.group_invites;
begin
  update public.group_invites set revoked_at = now()
  where group_id = p_group_id and revoked_at is null;

  loop
    insert into public.group_invites (group_id, code, created_by, expires_at)
    values (p_group_id, private.random_code(8), p_user_id, p_expires_at)
    on conflict (code) do nothing
    returning * into v_invite;
    exit when found;
  end loop;

  return v_invite;
end;
$$;

create function public.create_group(p_name text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_name text := private.clean_name(p_name);
  v_group public.groups;
begin
  if v_name is null or char_length(v_name) not between 2 and 40 then
    raise exception 'O nome do grupo precisa ter de 2 a 40 caracteres.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.groups where created_by = v_uid) >= 50 then
    raise exception 'Você já criou grupos demais. Use um dos que já existem.' using errcode = 'P0001';
  end if;

  loop
    insert into public.groups (slug, name, created_by)
    values (private.slugify(v_name) || '-' || lower(private.random_code(4)), v_name, v_uid)
    on conflict (slug) do nothing
    returning * into v_group;
    exit when found;
  end loop;

  insert into public.group_members (group_id, user_id, role) values (v_group.id, v_uid, 'owner');
  perform private.new_invite(v_group.id, v_uid, null);

  return jsonb_build_object('id', v_group.id, 'slug', v_group.slug);
end;
$$;

create function public.update_group(
  p_group_id uuid,
  p_name text,
  p_avatar_path text,
  p_members_can_create_matches boolean
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_name text := private.clean_name(p_name);
begin
  perform private.require_role(p_group_id, v_uid, array['owner']::public.group_role[]);
  if v_name is null or char_length(v_name) not between 2 and 40 then
    raise exception 'O nome do grupo precisa ter de 2 a 40 caracteres.' using errcode = 'P0001';
  end if;

  update public.groups
  set name = v_name,
      avatar_path = nullif(p_avatar_path, ''),
      members_can_create_matches = coalesce(p_members_can_create_matches, members_can_create_matches)
  where id = p_group_id;

  perform private.notify_group(p_group_id, 'group', '{}'::jsonb);
end;
$$;

-- Apaga o grupo e tudo que é dele: partidas, estatísticas, convites. O nome digitado é a
-- confirmação de que não foi sem querer.
create function public.delete_group(p_group_id uuid, p_name text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_group public.groups;
begin
  select * into v_group from public.groups where id = p_group_id for update;
  perform private.require_role(p_group_id, v_uid, array['owner']::public.group_role[]);
  if lower(private.clean_name(p_name)) is distinct from lower(v_group.name) then
    raise exception 'O nome não confere. Digite "%" para excluir o grupo.', v_group.name
      using errcode = 'P0001', hint = 'name_mismatch';
  end if;
  if exists (select 1 from public.matches where group_id = p_group_id and status = 'in_progress') then
    raise exception 'Tem partida em andamento neste grupo. Encerre ou cancele a partida antes de excluir.'
      using errcode = 'P0001', hint = 'live_match';
  end if;

  perform private.notify_group(p_group_id, 'group', jsonb_build_object('deleted', true, 'by', v_uid));
  delete from public.groups where id = p_group_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Convites
-- ---------------------------------------------------------------------------

create function private.find_invite(p_code text)
returns public.group_invites
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.group_invites
  where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
    and revoked_at is null
    and (expires_at is null or expires_at > now());
$$;

-- Prévia para quem abriu o link, com ou sem conta. Mostra só o que o convite já revela.
create function public.get_invite(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_invite public.group_invites := private.find_invite(p_code);
begin
  if v_invite.id is null then
    return null;
  end if;
  return (
    select jsonb_build_object(
      'code', v_invite.code,
      'group', jsonb_build_object('id', g.id, 'slug', g.slug, 'name', g.name, 'avatar_path', g.avatar_path),
      'members', (select count(*) from public.group_members m where m.group_id = g.id and m.left_at is null),
      'invited_by', (select display_name from public.profiles where id = v_invite.created_by),
      'already_member', private.member_role(g.id, auth.uid()) is not null
    )
    from public.groups g where g.id = v_invite.group_id
  );
end;
$$;

create function public.join_group(p_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_invite public.group_invites := private.find_invite(p_code);
  v_group public.groups;
  v_role public.group_role := 'member';
begin
  if v_invite.id is null then
    raise exception 'Convite inválido ou vencido. Peça um novo para o grupo.'
      using errcode = 'P0001', hint = 'invalid_invite';
  end if;

  -- A trava no grupo evita que duas entradas simultâneas virem dois líderes.
  select * into v_group from public.groups where id = v_invite.group_id for update;

  if private.member_role(v_group.id, v_uid) is not null then
    return jsonb_build_object('id', v_group.id, 'slug', v_group.slug, 'already_member', true);
  end if;

  -- Só fica sem líder o grupo de uma conta apagada: aí quem entra assume.
  if not exists (select 1 from public.group_members
                 where group_id = v_group.id and role = 'owner' and left_at is null) then
    v_role := 'owner';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (v_group.id, v_uid, v_role)
  on conflict (group_id, user_id)
    do update set left_at = null, joined_at = now(), role = excluded.role;

  update public.group_invites set uses = uses + 1 where id = v_invite.id;
  perform private.notify_group(v_group.id, 'members', jsonb_build_object('joined', v_uid));

  return jsonb_build_object('id', v_group.id, 'slug', v_group.slug, 'already_member', false);
end;
$$;

-- Todo mundo do grupo pode convidar com o código em vigor. Trocar um código que ainda vale
-- derruba o link que os outros já mandaram, e por isso é só com o líder.
create function public.renew_invite(p_group_id uuid, p_valid_for_hours integer default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_role public.group_role;
  v_invite public.group_invites;
begin
  perform 1 from public.groups where id = p_group_id for update;
  v_role := private.require_role(p_group_id, v_uid, array['owner', 'admin', 'member']::public.group_role[]);
  if v_role <> 'owner' and exists (
    select 1 from public.group_invites
    where group_id = p_group_id and revoked_at is null and (expires_at is null or expires_at > now())
  ) then
    raise exception 'O convite atual ainda vale. Só o líder do grupo pode trocar o código.'
      using errcode = '42501', hint = 'not_allowed';
  end if;
  if p_valid_for_hours is not null and p_valid_for_hours not between 1 and 24 * 90 then
    raise exception 'A validade do convite vai de 1 hora a 90 dias.' using errcode = 'P0001';
  end if;

  v_invite := private.new_invite(p_group_id, v_uid, now() + make_interval(hours => p_valid_for_hours));
  perform private.notify_group(p_group_id, 'group', '{}'::jsonb);

  return jsonb_build_object('code', v_invite.code, 'expires_at', v_invite.expires_at);
end;
$$;

-- ---------------------------------------------------------------------------
-- Participantes
-- ---------------------------------------------------------------------------

-- O líder só sai depois de escolher quem fica no lugar dele: as duas coisas acontecem juntas.
create function public.leave_group(p_group_id uuid, p_new_leader uuid default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_role public.group_role;
begin
  perform 1 from public.groups where id = p_group_id for update;
  v_role := private.require_role(p_group_id, v_uid, array['owner', 'admin', 'member']::public.group_role[]);
  perform private.assert_free_to_leave(p_group_id, v_uid,
    'Você está em uma partida em andamento neste grupo. Encerre ou cancele a partida antes de sair.');

  if v_role = 'owner' then
    if not exists (select 1 from public.group_members
                   where group_id = p_group_id and user_id <> v_uid and left_at is null) then
      raise exception 'Só tem você no grupo. Para sair, exclua o grupo.'
        using errcode = 'P0001', hint = 'last_member';
    end if;
    if p_new_leader is null or p_new_leader = v_uid
      or private.member_role(p_group_id, p_new_leader) is null then
      raise exception 'Escolha quem vai liderar o grupo antes de sair.'
        using errcode = 'P0001', hint = 'leader_required';
    end if;
  end if;

  update public.group_members set left_at = now(), role = 'member'
  where group_id = p_group_id and user_id = v_uid;
  if v_role = 'owner' then
    update public.group_members set role = 'owner'
    where group_id = p_group_id and user_id = p_new_leader;
  end if;
  perform private.release_scoring(p_group_id, v_uid);

  perform private.notify_group(p_group_id, 'members', jsonb_build_object('left', v_uid));
end;
$$;

create function public.remove_member(p_group_id uuid, p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_role public.group_role;
  v_target public.group_role;
begin
  perform 1 from public.groups where id = p_group_id for update;
  v_role := private.require_role(p_group_id, v_uid, array['owner', 'admin']::public.group_role[]);
  v_target := private.member_role(p_group_id, p_user_id);

  if v_target is null then
    raise exception 'Essa pessoa já não faz parte do grupo.' using errcode = 'P0001';
  end if;
  if p_user_id = v_uid then
    raise exception 'Para sair do grupo, use a opção "Sair do grupo".' using errcode = 'P0001';
  end if;
  if v_target = 'owner' or (v_target = 'admin' and v_role <> 'owner') then
    raise exception 'Só o líder do grupo pode remover um admin.' using errcode = '42501', hint = 'not_allowed';
  end if;
  perform private.assert_free_to_leave(p_group_id, p_user_id,
    'Essa pessoa está em uma partida em andamento. Espere a partida terminar.');

  update public.group_members set left_at = now(), role = 'member'
  where group_id = p_group_id and user_id = p_user_id;
  perform private.release_scoring(p_group_id, p_user_id);

  perform private.notify_group(p_group_id, 'members', jsonb_build_object('removed', p_user_id));
end;
$$;

create function public.set_member_role(p_group_id uuid, p_user_id uuid, p_role public.group_role)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  perform 1 from public.groups where id = p_group_id for update;
  perform private.require_role(p_group_id, v_uid, array['owner']::public.group_role[]);

  if p_user_id = v_uid then
    raise exception 'Passe a liderança para outra pessoa antes de mudar o seu papel.' using errcode = 'P0001';
  end if;
  if private.member_role(p_group_id, p_user_id) is null then
    raise exception 'Essa pessoa já não faz parte do grupo.' using errcode = 'P0001';
  end if;

  -- Passar a liderança: quem era líder vira admin.
  if p_role = 'owner' then
    update public.group_members set role = 'admin'
    where group_id = p_group_id and user_id = v_uid;
  end if;

  update public.group_members set role = p_role
  where group_id = p_group_id and user_id = p_user_id;

  perform private.notify_group(p_group_id, 'members', jsonb_build_object('role_changed', p_user_id));
end;
$$;

-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.my_group_ids(),
  private.visible_profile_ids(),
  private.can_access_topic(text),
  private.can_write_group_photo(text),
  private.can_clean_group_photo(text)
to authenticated;

revoke execute on function
  public.heartbeat(),
  public.go_offline(),
  public.create_group(text),
  public.update_group(uuid, text, text, boolean),
  public.delete_group(uuid, text),
  public.get_invite(text),
  public.join_group(text),
  public.renew_invite(uuid, integer),
  public.leave_group(uuid, uuid),
  public.remove_member(uuid, uuid),
  public.set_member_role(uuid, uuid, public.group_role)
from public, anon, authenticated;

grant execute on function public.get_invite(text) to anon, authenticated;
grant execute on function
  public.heartbeat(),
  public.go_offline(),
  public.create_group(text),
  public.update_group(uuid, text, text, boolean),
  public.delete_group(uuid, text),
  public.join_group(text),
  public.renew_invite(uuid, integer),
  public.leave_group(uuid, uuid),
  public.remove_member(uuid, uuid),
  public.set_member_role(uuid, uuid, public.group_role)
to authenticated;
