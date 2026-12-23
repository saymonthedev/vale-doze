-- Qualquer pessoa do grupo começa uma partida, e quem começa marca os pontos.
--
-- Antes, o líder podia reservar isso para os admins. A coluna members_can_create_matches e o
-- último parâmetro de update_group continuam existindo, sem efeito nenhum: quem está com a
-- versão anterior do aplicativo aberta no celular ainda lê uma e envia o outro.

create or replace function public.create_match(
  p_group_id uuid,
  p_seats uuid[],
  p_name text default null,
  p_dealer integer default 0,
  p_client_token uuid default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_name text := private.clean_name(p_name);
  m public.matches;
  v_event bigint;
begin
  -- A trava no grupo numera as partidas em ordem e impede que duas salas abertas ao mesmo
  -- tempo chamem a mesma pessoa.
  perform 1 from public.groups where id = p_group_id for update;
  perform private.require_role(p_group_id, v_uid, array['owner', 'admin', 'member']::public.group_role[]);

  -- Toque duplo em "Começar partida": devolve a partida que já nasceu.
  if p_client_token is not null then
    select * into m from public.matches
    where client_token = p_client_token and created_by = v_uid and group_id = p_group_id;
    if m.id is not null then
      return jsonb_build_object('id', m.id, 'created', false);
    end if;
  end if;

  if char_length(v_name) > 40 then
    raise exception 'O nome da partida pode ter até 40 caracteres.' using errcode = 'P0001';
  end if;
  if p_dealer is null or p_dealer not between 0 and 3 then
    raise exception 'Escolha quem dá as cartas na primeira mão.' using errcode = 'P0001';
  end if;

  if cardinality(p_seats) is distinct from 4 or array_position(p_seats, null) is not null then
    raise exception 'Escolha as quatro pessoas que vão jogar.' using errcode = 'P0001', hint = 'incomplete_teams';
  end if;
  if (select count(distinct p) from unnest(p_seats) as p) <> 4 then
    raise exception 'Uma pessoa não pode ocupar dois lugares na mesma partida.'
      using errcode = 'P0001', hint = 'duplicate_player';
  end if;
  if exists (select 1 from unnest(p_seats) as p where private.member_role(p_group_id, p) is null) then
    raise exception 'As quatro pessoas precisam fazer parte do grupo.'
      using errcode = 'P0001', hint = 'not_a_member';
  end if;
  perform private.assert_nobody_is_playing(p_group_id, p_seats);

  insert into public.matches (
    group_id, number, name, created_by, leader_id, scorer_id, first_dealer, client_token)
  values (
    p_group_id,
    coalesce((select max(number) from public.matches where group_id = p_group_id), 0) + 1,
    v_name, v_uid, v_uid, v_uid, p_dealer, p_client_token)
  returning * into m;

  insert into public.match_teams (match_id, group_id, side, duo_key)
  select m.id, p_group_id, t.side, least(t.one::text, t.two::text) || ':' || greatest(t.one::text, t.two::text)
  from (values
    ('A'::public.team_side, p_seats[1], p_seats[3]),
    ('B'::public.team_side, p_seats[2], p_seats[4])
  ) as t (side, one, two);

  insert into public.match_players (match_id, group_id, user_id, side, seat)
  select m.id, p_group_id, s.user_id,
    case when s.position % 2 = 1 then 'A' else 'B' end::public.team_side, s.position - 1
  from unnest(p_seats) with ordinality as s (user_id, position);

  perform public.heartbeat();
  v_event := private.log_event(m, v_uid, 'match_started', p_details => jsonb_build_object(
    'seats', to_jsonb(p_seats), 'dealer', p_dealer));

  perform private.publish_match(m, array[v_event]);
  perform private.notify_group(p_group_id, 'match_started', jsonb_build_object(
    'id', m.id, 'number', m.number, 'name', m.name, 'by', v_uid, 'players', to_jsonb(p_seats)));

  return jsonb_build_object('id', m.id, 'created', true);
end;
$$;

create or replace function public.update_group(
  p_group_id uuid,
  p_name text,
  p_avatar_path text,
  p_members_can_create_matches boolean default null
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

  update public.groups set name = v_name, avatar_path = nullif(p_avatar_path, '') where id = p_group_id;

  perform private.notify_group(p_group_id, 'group', '{}'::jsonb);
end;
$$;

update public.groups set members_can_create_matches = true where not members_can_create_matches;
comment on column public.groups.members_can_create_matches is
  'Sem efeito desde que qualquer pessoa do grupo cria partida. Fica para as versões anteriores do aplicativo.';

-- Excluir uma conta confere se ela criou algum grupo.
create index groups_created_by_idx on public.groups (created_by);
