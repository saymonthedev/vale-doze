-- Vale Doze · motor de pontuação do Truco Paulista
--
-- Regras do jogo (base: regulamento da Federação Paulista de Truco):
--   * partida até 12 pontos; mão comum vale 1; truco 3, seis 6, nove 9, doze 12;
--   * quem corre entrega o valor que a mão tinha antes do pedido (1, 3, 6 ou 9);
--   * os aumentos se alternam entre as duplas;
--   * não se aumenta quando só ganhar a mão, no valor atual, já fecha a partida;
--   * rodadas: empate na 1ª decide na 2ª; empate na 2ª ou na 3ª fica com quem fez a 1ª;
--     empate na 1ª e na 2ª decide na 3ª; três empates não dão ponto a ninguém;
--   * mão de onze: a dupla com 11 joga valendo 3 ou corre e dá 1, sem truco;
--   * mão de ferro (11 a 11): sem truco, quem ganhar leva a partida;
--   * o pé dá as cartas e joga por último, o mão fica à direita dele e abre a mão. A cada
--     mão, as cartas passam para a direita.
--
-- Regras da partida no aplicativo:
--   * quem cria a partida marca, as outras pessoas do grupo assistem ao vivo;
--   * quem está jogando não entra em outra partida do mesmo grupo até a dele acabar.
--
-- A partida é uma lista de mãos (matches.hands). Marcou, a mão fechou e a próxima já
-- começou: ninguém precisa avisar. O número da mão, e com ele o mão e o pé, sai sempre
-- dessa lista, então qualquer correção acerta a ordem junto. Quem marca é gente, e gente
-- erra: dá para passar a mão para a outra dupla, mudar quanto ela valeu ou apagá-la.
--
-- Muita gente soma um truco de 1 em 1. Os toques seguidos aumentam a mesma mão (fix_hand),
-- e a ordem anda uma vez só. Como nenhuma mão vale 2, dois pontos seguidos são duas mãos.
--
-- Toda mudança segue o mesmo caminho: trava a partida, confere permissão, estado e versão,
-- aplica a regra, grava o evento de auditoria e transmite o novo estado.

-- ---------------------------------------------------------------------------
-- Regras puras
-- ---------------------------------------------------------------------------

create function private.other_side(p_side public.team_side)
returns public.team_side
language sql
immutable
set search_path = ''
as $$
  select case p_side when 'A' then 'B'::public.team_side when 'B' then 'A'::public.team_side end;
$$;

create function private.next_stake(p_stake integer)
returns smallint
language sql
immutable
set search_path = ''
as $$
  select case p_stake when 1 then 3 when 3 then 6 when 6 then 9 when 9 then 12 end::smallint;
$$;

create function private.stake_name(p_stake integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_stake when 3 then 'truco' when 6 then 'seis' when 9 then 'nove' when 12 then 'doze'
    else p_stake::text end;
$$;

-- Resultado da mão a partir das rodadas (A, B ou E de empate).
-- Devolve A ou B quando há vencedor, E quando as três empatam e nulo se falta jogar.
create function private.hand_outcome(p_tricks text[])
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_first text := p_tricks[1];
  v_second text := p_tricks[2];
  v_third text := p_tricks[3];
begin
  if v_second is null then
    return null;
  end if;

  if v_first = 'E' then
    -- Primeira empatada: leva quem fizer a próxima.
    if v_second <> 'E' then
      return v_second;
    end if;
    return v_third;
  end if;

  if v_second in ('E', v_first) then
    return v_first;
  end if;
  -- Uma para cada: a terceira decide e, se empatar, vale a primeira.
  return case when v_third = 'E' then v_first else v_third end;
end;
$$;

create function private.kind_for_score(p_score_a integer, p_score_b integer)
returns public.hand_kind
language sql
immutable
set search_path = ''
as $$
  select case
    when p_score_a = 11 and p_score_b = 11 then 'iron'::public.hand_kind
    when p_score_a = 11 or p_score_b = 11 then 'eleven'::public.hand_kind
    else 'normal'::public.hand_kind
  end;
$$;

-- A mão pode chegar a este valor? Precisa existir uma sequência alternada de pedidos em
-- que cada dupla ainda não fecharia a partida com o valor anterior.
create function private.is_stake_reachable(p_score_a integer, p_score_b integer, p_stake integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_stake = 1 or (
    p_stake in (3, 6, 9, 12) and exists (
      select 1
      from (values (p_score_a, p_score_b), (p_score_b, p_score_a)) as o (caller, other)
      where o.caller + 1 < 12
        and (p_stake < 6 or o.other + 3 < 12)
        and (p_stake < 9 or o.caller + 6 < 12)
        and (p_stake < 12 or o.other + 9 < 12)
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- A lista de mãos
-- ---------------------------------------------------------------------------

create function private.hand_text(p_side public.team_side, p_points integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_side is null then 'E' else p_side::text || p_points end;
$$;

create function private.hand_side(p_hand text)
returns public.team_side
language sql
immutable
set search_path = ''
as $$
  select case left(p_hand, 1) when 'A' then 'A'::public.team_side when 'B' then 'B'::public.team_side end;
$$;

create function private.hand_points(p_hand text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when left(p_hand, 1) in ('A', 'B') then substr(p_hand, 2)::integer else 0 end;
$$;

-- Quantas mãos foram jogadas. Uma mão vale 1, 3, 6, 9 ou 12; o que passa disso são mãos de
-- 1 marcadas em seguida: 2 são duas mãos, 4 são um truco e mais uma.
create function private.count_hands(p_hands text[])
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(sum(case
    when h = '=' then 0
    when h = 'E' then 1
    when private.hand_points(h) < 3 then private.hand_points(h)
    else 1 + private.hand_points(h) % 3
  end), 0)::integer
  from unnest(p_hands) as h;
$$;

-- A mão mais recente que ainda pode ser corrigida: de uma dupla ou, sem dupla, de qualquer
-- uma. Antes de um placar corrigido à mão, nada mais se mexe.
create function private.last_hand(p_hands text[], p_side public.team_side default null)
returns integer
language sql
immutable
set search_path = ''
as $$
  select max(h.position)::integer
  from unnest(p_hands) with ordinality as h (hand, position)
  where h.hand <> '='
    and (p_side is null or private.hand_side(h.hand) = p_side)
    and h.position > coalesce((
      select max(b.position) from unnest(p_hands) with ordinality as b (hand, position) where b.hand = '='), 0);
$$;

-- ---------------------------------------------------------------------------
-- Estado da partida
-- ---------------------------------------------------------------------------

create function private.score_of(m public.matches, p_side public.team_side)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_side when 'A' then m.score_a else m.score_b end::integer;
$$;

create function private.with_score(m public.matches, p_side public.team_side, p_score integer)
returns public.matches
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_side = 'A' then m.score_a := p_score; else m.score_b := p_score; end if;
  return m;
end;
$$;

-- Cadeira do pé, que dá as cartas. O mão é a cadeira seguinte.
create function private.dealer_seat(m public.matches)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (m.first_dealer + m.hand_number - 1) % 4;
$$;

create function private.can_raise(m public.matches, p_side public.team_side)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select m.status = 'in_progress'
    and m.hand_kind = 'normal'
    and m.raise_to is null
    and m.hand_stake < 12
    and coalesce(m.raise_right = p_side, true)
    and private.score_of(m, p_side) + m.hand_stake < 12;
$$;

create function private.can_counter_raise(m public.matches)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    m.status = 'in_progress'
      and m.raise_to < 12
      and private.score_of(m, private.other_side(m.raise_by)) + m.raise_to < 12,
    false);
$$;

create function private.reset_hand(m public.matches)
returns public.matches
language plpgsql
stable
set search_path = ''
as $$
begin
  m.hand_kind := private.kind_for_score(m.score_a, m.score_b);
  m.hand_stake := 1;
  m.hand_tricks := '{}';
  m.raise_by := null;
  m.raise_to := null;
  m.raise_right := null;
  m.eleven_accepted := false;
  return m;
end;
$$;

-- Fecha a mão: credita os pontos (o placar para em 12) e já abre a próxima.
create function private.close_hand(m public.matches, p_side public.team_side, p_points integer)
returns public.matches
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_side is not null then
    m := private.with_score(m, p_side, least(12, private.score_of(m, p_side) + p_points));
  end if;
  m.hands := m.hands || private.hand_text(p_side, p_points);
  m.hand_number := 1 + private.count_hands(m.hands);
  return private.reset_hand(m);
end;
$$;

-- Troca uma mão já marcada por outra, ou por nenhuma, e acerta o placar e a ordem. A mão em
-- jogo só recomeça se a correção criar ou desfizer uma mão de onze ou de ferro.
create function private.rewrite_hand(m public.matches, p_position integer, p_hand text)
returns public.matches
language plpgsql
stable
set search_path = ''
as $$
declare
  v_old text := m.hands[p_position];
begin
  if private.hand_side(v_old) is not null then
    m := private.with_score(m, private.hand_side(v_old),
      private.score_of(m, private.hand_side(v_old)) - private.hand_points(v_old));
  end if;
  if private.hand_side(p_hand) is not null then
    m := private.with_score(m, private.hand_side(p_hand),
      least(12, private.score_of(m, private.hand_side(p_hand)) + private.hand_points(p_hand)));
  end if;
  m.hands := m.hands[:p_position - 1]
    || case when p_hand is null then '{}'::text[] else array[p_hand] end
    || m.hands[p_position + 1:];
  m.hand_number := 1 + private.count_hands(m.hands);
  if private.kind_for_score(m.score_a, m.score_b) <> m.hand_kind then
    m := private.reset_hand(m);
  end if;
  return m;
end;
$$;

create function private.match_snapshot(m public.matches)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'A', m.score_a,
    'B', m.score_b,
    'hands', to_jsonb(m.hands),
    'first_dealer', m.first_dealer,
    'hand_kind', m.hand_kind,
    'hand_stake', m.hand_stake,
    'hand_tricks', to_jsonb(m.hand_tricks),
    'raise_by', m.raise_by,
    'raise_to', m.raise_to,
    'raise_right', m.raise_right,
    'eleven_accepted', m.eleven_accepted
  );
$$;

create function private.match_restore(m public.matches, p_state jsonb)
returns public.matches
language plpgsql
stable
set search_path = ''
as $$
begin
  m.score_a := (p_state ->> 'A')::smallint;
  m.score_b := (p_state ->> 'B')::smallint;
  m.hands := array(select jsonb_array_elements_text(p_state -> 'hands'));
  m.hand_number := 1 + private.count_hands(m.hands);
  m.first_dealer := (p_state ->> 'first_dealer')::smallint;
  m.hand_kind := (p_state ->> 'hand_kind')::public.hand_kind;
  m.hand_stake := (p_state ->> 'hand_stake')::smallint;
  m.hand_tricks := array(select jsonb_array_elements_text(p_state -> 'hand_tricks'));
  m.raise_by := (p_state ->> 'raise_by')::public.team_side;
  m.raise_to := (p_state ->> 'raise_to')::smallint;
  m.raise_right := (p_state ->> 'raise_right')::public.team_side;
  m.eleven_accepted := (p_state ->> 'eleven_accepted')::boolean;
  return m;
end;
$$;

-- Último lance que ainda vale e pode ser desfeito.
create function private.last_move(p_match_id uuid)
returns public.match_events
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.match_events
  where match_id = p_match_id and undoable and undone_at is null
  order by seq desc
  limit 1;
$$;

create function private.save_match(m public.matches)
returns public.matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_saved public.matches;
begin
  update public.matches set
    status = m.status,
    scorer_id = m.scorer_id,
    score_a = m.score_a,
    score_b = m.score_b,
    winner = m.winner,
    hands = m.hands,
    hand_number = m.hand_number,
    first_dealer = m.first_dealer,
    hand_kind = m.hand_kind,
    hand_stake = m.hand_stake,
    hand_tricks = m.hand_tricks,
    raise_by = m.raise_by,
    raise_to = m.raise_to,
    raise_right = m.raise_right,
    eleven_accepted = m.eleven_accepted,
    finished_at = m.finished_at,
    cancelled_at = m.cancelled_at,
    version = version + 1
  where id = m.id
  returning * into v_saved;
  return v_saved;
end;
$$;

create function private.log_event(
  m public.matches,
  p_actor uuid,
  p_type public.match_event_type,
  p_side public.team_side default null,
  p_points integer default null,
  p_stake integer default null,
  p_details jsonb default '{}'::jsonb,
  p_before jsonb default null,
  p_hand_number integer default null
)
returns bigint
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.match_events (
    match_id, group_id, seq, type, actor_id, side, points, stake, hand_number,
    score_a, score_b, details, undoable, state_before)
  select
    m.id, m.group_id,
    coalesce((select max(seq) from public.match_events where match_id = m.id), 0) + 1,
    p_type, p_actor, p_side, p_points, p_stake,
    coalesce(p_hand_number, m.hand_number),
    m.score_a, m.score_b, coalesce(p_details, '{}'::jsonb), p_before is not null, p_before
  returning id;
$$;

-- ---------------------------------------------------------------------------
-- O que o aplicativo recebe
-- ---------------------------------------------------------------------------

create function private.match_json(m public.matches)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', m.id,
    'group_id', m.group_id,
    'number', m.number,
    'name', m.name,
    'status', m.status,
    'version', m.version,
    'score_a', m.score_a,
    'score_b', m.score_b,
    'winner', m.winner,
    'leader_id', m.leader_id,
    'scorer_id', m.scorer_id,
    'started_at', m.started_at,
    'finished_at', m.finished_at,
    'cancelled_at', m.cancelled_at,
    'hand', jsonb_build_object(
      'number', m.hand_number,
      'dealer', private.dealer_seat(m),
      'kind', m.hand_kind,
      'stake', m.hand_stake,
      'tricks', to_jsonb(m.hand_tricks),
      'raise_by', m.raise_by,
      'raise_to', m.raise_to,
      'raise_right', m.raise_right,
      'eleven_side', case when m.hand_kind = 'eleven'
        then case when m.score_a = 11 then 'A' else 'B' end end,
      'eleven_accepted', m.eleven_accepted
    ),
    'hands', to_jsonb(m.hands),
    -- O que as regras permitem agora. A tela só obedece.
    'options', jsonb_build_object(
      'win_hand', m.status = 'in_progress' and m.raise_to is null,
      'raise_a', private.can_raise(m, 'A'),
      'raise_b', private.can_raise(m, 'B'),
      'counter_raise', private.can_counter_raise(m),
      'stakes', case
        when m.status = 'in_progress' and m.hand_kind = 'normal' and m.raise_to is null then (
          select jsonb_agg(s order by s) from unnest(array[1, 3, 6, 9, 12]) as s
          where private.is_stake_reachable(m.score_a, m.score_b, s))
        else '[]'::jsonb end,
      'undo', m.status = 'in_progress' and exists (
        select 1 from public.match_events e
        where e.match_id = m.id and e.undoable and e.undone_at is null)
    )
  );
$$;

create function private.event_json(e public.match_events)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'seq', e.seq,
    'type', e.type,
    'actor_id', e.actor_id,
    'side', e.side,
    'points', e.points,
    'stake', e.stake,
    'hand_number', e.hand_number,
    'score_a', e.score_a,
    'score_b', e.score_b,
    'details', e.details,
    'undone_at', e.undone_at,
    'undone_by', e.undone_by,
    'created_at', e.created_at
  );
$$;

-- Transmite para quem está na partida (estado completo) e para o grupo (resumo), e devolve o mesmo
-- conteúdo para quem chamou.
create function private.publish_match(m public.matches, p_event_ids bigint[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_payload jsonb;
begin
  v_payload := jsonb_build_object(
    'match', private.match_json(m),
    'events', (
      select coalesce(jsonb_agg(private.event_json(e) order by e.seq), '[]'::jsonb)
      from public.match_events e where e.id = any (p_event_ids))
  );

  perform realtime.send(v_payload, 'state', 'match:' || m.id::text, true);
  perform private.notify_group(m.group_id, 'match', jsonb_build_object(
    'id', m.id,
    'version', m.version,
    'status', m.status,
    'score_a', m.score_a,
    'score_b', m.score_b,
    'winner', m.winner,
    'scorer_id', m.scorer_id,
    'hand_number', m.hand_number,
    'hand_stake', m.hand_stake,
    'hand_kind', m.hand_kind
  ));

  return v_payload;
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------

-- Trava a partida e garante que quem chamou é do grupo. Para quem não é, ela não existe.
create function private.lock_match(p_match_id uuid, p_user_id uuid)
returns public.matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  m public.matches;
begin
  select * into m from public.matches where id = p_match_id for update;
  if m.id is null or private.member_role(m.group_id, p_user_id) is null then
    raise exception 'Partida não encontrada.' using errcode = 'PT404', hint = 'match_not_found';
  end if;
  return m;
end;
$$;

create function private.assert_live(m public.matches)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if m.status = 'finished' then
    raise exception 'Esta partida já foi encerrada.' using errcode = 'PT409', hint = 'match_closed';
  elsif m.status = 'cancelled' then
    raise exception 'Esta partida foi cancelada.' using errcode = 'PT409', hint = 'match_closed';
  end if;
end;
$$;

create function private.plays_in(p_match_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.match_players where match_id = p_match_id and user_id = p_user_id);
$$;

create function private.player_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select display_name from public.profiles where id = p_user_id;
$$;

-- Quem já está em uma partida em andamento do grupo, fora a partida informada.
create function private.assert_nobody_is_playing(p_group_id uuid, p_user_ids uuid[], p_except uuid default null)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_names text;
begin
  select string_agg(p.display_name, ', ' order by p.display_name) into v_names
  from public.profiles p
  where p.id = any (p_user_ids) and exists (
    select 1
    from public.match_players mp
    join public.matches live on live.id = mp.match_id
    where mp.user_id = p.id
      and mp.group_id = p_group_id
      and live.status = 'in_progress'
      and live.id is distinct from p_except);
  if v_names is not null then
    raise exception 'Já em outra partida: %. Espere a partida acabar para chamar de novo.', v_names
      using errcode = 'P0001', hint = 'player_busy';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Criar a partida
-- ---------------------------------------------------------------------------
-- p_seats: as quatro pessoas na ordem em que estão sentadas, andando para a direita.
--          1ª e 3ª formam uma dupla, 2ª e 4ª a outra. Não precisam estar online.
-- p_dealer: cadeira (0 a 3) de quem dá as cartas na primeira mão, o pé.

create function public.create_match(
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
  v_role public.group_role;
  v_group public.groups;
  v_name text := private.clean_name(p_name);
  m public.matches;
  v_event bigint;
begin
  -- A trava no grupo numera as partidas em ordem e impede que duas salas abertas ao mesmo
  -- tempo chamem a mesma pessoa.
  select * into v_group from public.groups where id = p_group_id for update;
  v_role := private.require_role(p_group_id, v_uid, array['owner', 'admin', 'member']::public.group_role[]);

  -- Toque duplo em "Começar partida": devolve a partida que já nasceu.
  if p_client_token is not null then
    select * into m from public.matches
    where client_token = p_client_token and created_by = v_uid and group_id = p_group_id;
    if m.id is not null then
      return jsonb_build_object('id', m.id, 'created', false);
    end if;
  end if;

  if v_role = 'member' and not v_group.members_can_create_matches then
    raise exception 'Neste grupo, só o líder e os admins criam partidas.' using errcode = '42501';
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

-- ---------------------------------------------------------------------------
-- Marcar pontos
-- ---------------------------------------------------------------------------
-- p_action:
--   win_hand       p_side ganhou a mão, pelo valor atual. Já abre a próxima
--   fix_hand       a mão p_hand (nulo: a última) foi de p_side valendo p_value, ou empatou se
--                  p_side é nulo. Serve para o ponto na dupla errada e para somar de 1 em 1
--   drop_hand      a mão p_hand (nulo: a última) não aconteceu
--   remove_point   tira 1 ponto da mão mais recente de p_side. Zerou, ela deixa de contar
--   tie_hand       as três rodadas empataram
--   trick          rodada para p_side (nulo: empate)
--   call_raise     p_side pediu truco, seis, nove ou doze
--   accept_raise   a outra dupla aceitou
--   counter_raise  a outra dupla aumentou
--   fold_raise     a outra dupla correu
--   set_stake      a mão passa a valer p_value, sem registrar quem pediu
--   play_eleven    mão de onze: vão jogar
--   fold_eleven    mão de onze: correram
--   set_score      corrige o placar para p_score_a e p_score_b, sem mexer em mão e pé
--   set_dealer     o pé desta mão é a cadeira p_value
--   undo           desfaz a última alteração

create function public.match_action(
  p_match_id uuid,
  p_version integer,
  p_action text,
  p_side public.team_side default null,
  p_value integer default null,
  p_score_a integer default null,
  p_score_b integer default null,
  p_hand integer default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  m public.matches := private.lock_match(p_match_id, v_uid);
  v_before jsonb := private.match_snapshot(m);
  v_last public.match_events := private.last_move(p_match_id);
  v_responder public.team_side := private.other_side(m.raise_by);
  v_eleven_side public.team_side := case
    when m.hand_kind <> 'eleven' then null when m.score_a = 11 then 'A' else 'B' end;
  v_type public.match_event_type;
  v_side public.team_side := p_side;
  v_points integer;
  v_stake integer;
  v_details jsonb := '{}'::jsonb;
  v_hand_number integer := m.hand_number;
  v_position integer;
  v_hand text;
  v_tricks text[];
  v_outcome text;
  v_events bigint[] := '{}';
begin
  perform private.assert_live(m);
  if m.scorer_id <> v_uid then
    raise exception '% está marcando esta partida. Você está assistindo.', private.player_name(m.scorer_id)
      using errcode = '42501', hint = 'not_scorer';
  end if;
  if p_version is distinct from m.version then
    raise exception 'O placar mudou em outro aparelho. Confira e tente de novo.'
      using errcode = 'PT409', hint = 'version_conflict';
  end if;

  if p_action in ('win_hand', 'remove_point', 'call_raise') and p_side is null then
    raise exception 'Escolha a dupla.' using errcode = 'P0001';
  end if;
  -- Com um pedido no ar, falta saber se aceitaram: disso depende quanto a mão vale.
  if p_action in ('win_hand', 'tie_hand', 'trick', 'set_stake', 'call_raise') and m.raise_to is not null then
    raise exception 'Responda ao pedido de % antes de continuar.', private.stake_name(m.raise_to)
      using errcode = 'P0001', hint = 'raise_pending';
  end if;
  if p_action in ('accept_raise', 'counter_raise', 'fold_raise') and m.raise_to is null then
    raise exception 'Não há pedido esperando resposta.' using errcode = 'P0001', hint = 'no_raise';
  end if;
  if p_action in ('play_eleven', 'fold_eleven') and (v_eleven_side is null or m.eleven_accepted) then
    raise exception 'Não há mão de onze esperando decisão.' using errcode = 'P0001';
  end if;
  if p_action in ('call_raise', 'set_stake') and m.hand_kind <> 'normal' then
    raise exception '%', case m.hand_kind
        when 'eleven' then 'Na mão de onze não se pede truco.'
        else 'Na mão de ferro não se pede truco.' end
      using errcode = 'P0001', hint = 'raise_forbidden';
  end if;

  -- Qual mão da lista muda.
  if p_action in ('fix_hand', 'drop_hand', 'remove_point') then
    v_position := private.last_hand(m.hands, case when p_action = 'remove_point' then p_side end);
    if p_action <> 'remove_point' then
      if v_position is null or p_hand < 1 or p_hand > v_position
        or m.hands[p_hand] = '=' or '=' = any (m.hands[p_hand + 1:]) then
        raise exception 'Essa mão não pode mais ser corrigida.' using errcode = 'P0001', hint = 'hand_closed';
      end if;
      v_position := coalesce(p_hand, v_position);
    end if;
    v_hand := m.hands[v_position];
  end if;

  case p_action
    when 'win_hand' then
      if v_eleven_side is not null and not m.eleven_accepted and p_side <> v_eleven_side then
        -- Mão de onze sem decisão e ponto para a outra dupla: correram.
        v_type := 'eleven_folded';
        v_points := 1;
      else
        v_type := 'hand_won';
        v_points := case when v_eleven_side is not null then 3 else m.hand_stake end;
      end if;
      v_stake := v_points;
      v_details := jsonb_build_object('kind', m.hand_kind, 'tricks', to_jsonb(m.hand_tricks));
      m := private.close_hand(m, p_side, v_points);

    when 'fix_hand' then
      if p_side is not null and (p_value is null or p_value not between 1 and 12) then
        raise exception 'Uma mão vale de 1 a 12.' using errcode = 'P0001';
      elsif private.hand_text(p_side, p_value) = v_hand then
        raise exception 'A mão já está assim.' using errcode = 'P0001', hint = 'nothing_to_change';
      end if;
      v_type := 'hand_fixed';
      v_points := case when p_side is null then 0 else p_value end;
      v_hand_number := 1 + private.count_hands(m.hands[:v_position - 1]);
      v_details := jsonb_build_object(
        'position', v_position, 'from', v_hand, 'to', private.hand_text(p_side, p_value));
      m := private.rewrite_hand(m, v_position, private.hand_text(p_side, p_value));

    when 'drop_hand' then
      v_type := 'hand_fixed';
      v_side := private.hand_side(v_hand);
      v_points := 0;
      v_hand_number := 1 + private.count_hands(m.hands[:v_position - 1]);
      v_details := jsonb_build_object('position', v_position, 'from', v_hand, 'to', null);
      m := private.rewrite_hand(m, v_position, null);

    when 'remove_point' then
      if private.score_of(m, p_side) = 0 then
        raise exception 'Essa dupla já está com zero.' using errcode = 'P0001';
      end if;
      if v_position is null then
        -- O ponto veio de um placar corrigido à mão: não pertence a mão nenhuma.
        v_type := 'point_removed';
        v_points := -1;
        m := private.with_score(m, p_side, private.score_of(m, p_side) - 1);
        if private.kind_for_score(m.score_a, m.score_b) <> m.hand_kind then
          m := private.reset_hand(m);
        end if;
      else
        v_type := 'hand_fixed';
        v_points := private.hand_points(v_hand) - 1;
        v_hand_number := 1 + private.count_hands(m.hands[:v_position - 1]);
        v_details := jsonb_build_object('position', v_position, 'from', v_hand,
          'to', case when v_points > 0 then private.hand_text(p_side, v_points) end);
        m := private.rewrite_hand(m, v_position, v_details ->> 'to');
      end if;

    when 'tie_hand' then
      v_type := 'hand_tied';
      v_side := null;
      v_points := 0;
      v_details := jsonb_build_object('kind', m.hand_kind, 'tricks', to_jsonb(m.hand_tricks));
      m := private.close_hand(m, null, 0);

    when 'trick' then
      -- Rodada registrada na mão de onze: então decidiram jogar.
      if v_eleven_side is not null and not m.eleven_accepted then
        m.eleven_accepted := true;
        m.hand_stake := 3;
      end if;
      v_tricks := m.hand_tricks || coalesce(p_side::text, 'E');
      v_outcome := private.hand_outcome(v_tricks);
      v_stake := m.hand_stake;
      if v_outcome is null then
        v_type := 'trick_recorded';
        v_details := jsonb_build_object('trick', cardinality(v_tricks));
        m.hand_tricks := v_tricks;
      else
        v_details := jsonb_build_object('kind', m.hand_kind, 'tricks', to_jsonb(v_tricks));
        if v_outcome = 'E' then
          v_type := 'hand_tied';
          v_side := null;
          v_points := 0;
        else
          v_type := 'hand_won';
          v_side := v_outcome::public.team_side;
          v_points := m.hand_stake;
        end if;
        m := private.close_hand(m, v_side, v_points);
      end if;

    when 'call_raise' then
      if m.hand_stake = 12 then
        raise exception 'A mão já vale 12.' using errcode = 'P0001', hint = 'raise_forbidden';
      elsif m.raise_right <> p_side then
        raise exception 'Quem fez o último pedido não pode aumentar de novo. A vez é da outra dupla.'
          using errcode = 'P0001', hint = 'raise_forbidden';
      elsif not private.can_raise(m, p_side) then
        raise exception 'Ganhando esta mão, essa dupla já fecha a partida. Não dá para aumentar.'
          using errcode = 'P0001', hint = 'raise_forbidden';
      end if;
      m.raise_by := p_side;
      m.raise_to := private.next_stake(m.hand_stake);
      v_type := 'raise_called';
      v_stake := m.raise_to;

    when 'accept_raise' then
      v_type := 'raise_accepted';
      v_side := v_responder;
      v_stake := m.raise_to;
      m.hand_stake := m.raise_to;
      m.raise_right := v_responder;
      m.raise_by := null;
      m.raise_to := null;

    when 'counter_raise' then
      if m.raise_to = 12 then
        raise exception 'Doze é o máximo. Só dá para aceitar ou correr.'
          using errcode = 'P0001', hint = 'raise_forbidden';
      elsif not private.can_counter_raise(m) then
        raise exception 'Aceitando, essa dupla já joga pela partida. Não dá para aumentar.'
          using errcode = 'P0001', hint = 'raise_forbidden';
      end if;
      m.hand_stake := m.raise_to;
      m.raise_by := v_responder;
      m.raise_to := private.next_stake(m.hand_stake);
      v_type := 'raise_called';
      v_side := v_responder;
      v_stake := m.raise_to;
      v_details := jsonb_build_object('counter', true);

    when 'fold_raise' then
      v_type := 'raise_declined';
      v_side := m.raise_by;
      v_points := m.hand_stake;
      v_stake := m.raise_to;
      m := private.close_hand(m, v_side, v_points);

    when 'set_stake' then
      if p_value is null or p_value = m.hand_stake
        or not private.is_stake_reachable(m.score_a, m.score_b, p_value) then
        raise exception 'Com este placar, a mão não pode valer isso.'
          using errcode = 'P0001', hint = 'raise_forbidden';
      end if;
      v_type := 'stake_set';
      v_side := null;
      v_stake := p_value;
      v_details := jsonb_build_object('from', m.hand_stake);
      m.hand_stake := p_value;
      m.raise_right := null;

    when 'play_eleven' then
      v_type := 'eleven_played';
      v_side := v_eleven_side;
      v_stake := 3;
      m.eleven_accepted := true;
      m.hand_stake := 3;

    when 'fold_eleven' then
      v_type := 'eleven_folded';
      v_side := private.other_side(v_eleven_side);
      v_points := 1;
      v_stake := 1;
      v_details := jsonb_build_object('kind', m.hand_kind);
      m := private.close_hand(m, v_side, 1);

    when 'set_score' then
      if p_score_a is null or p_score_b is null
        or p_score_a not between 0 and 11 or p_score_b not between 0 and 11 then
        raise exception 'O placar vai de 0 a 11. Para fechar a partida, marque a última mão.'
          using errcode = 'P0001';
      elsif p_score_a = m.score_a and p_score_b = m.score_b then
        raise exception 'O placar já está assim.' using errcode = 'P0001', hint = 'nothing_to_change';
      end if;
      v_type := 'score_set';
      v_side := null;
      v_details := jsonb_build_object('from', jsonb_build_object('A', m.score_a, 'B', m.score_b));
      m.score_a := p_score_a;
      m.score_b := p_score_b;
      m.hands := m.hands || '='::text;
      if private.kind_for_score(m.score_a, m.score_b) <> m.hand_kind then
        m := private.reset_hand(m);
      end if;

    when 'set_dealer' then
      if p_value is null or p_value not between 0 and 3 then
        raise exception 'Escolha quem está dando as cartas.' using errcode = 'P0001';
      end if;
      v_type := 'dealer_set';
      v_side := null;
      v_details := jsonb_build_object('seat', p_value, 'from', private.dealer_seat(m));
      m.first_dealer := ((p_value - m.hand_number + 1) % 4 + 4) % 4;

    when 'undo' then
      if v_last.id is null then
        raise exception 'Não há nada para desfazer.' using errcode = 'P0001', hint = 'nothing_to_undo';
      end if;
      m := private.match_restore(m, v_last.state_before);
      update public.match_events set undone_at = now(), undone_by = v_uid where id = v_last.id;
      v_events := array[v_last.id];
      v_type := 'undone';
      v_side := v_last.side;
      v_points := v_last.points;
      v_stake := v_last.stake;
      v_details := jsonb_build_object('seq', v_last.seq, 'type', v_last.type);
      v_before := null;

    else
      raise exception 'Ação desconhecida: %.', p_action using errcode = 'P0001';
  end case;

  -- Chegou a 12: a partida se encerra aqui, na mesma transação.
  if 12 in (m.score_a, m.score_b) then
    m.status := 'finished';
    m.winner := case when m.score_a = 12 then 'A' else 'B' end;
    m.finished_at := now();
  end if;

  m := private.save_match(m);
  v_events := v_events || private.log_event(
    m, v_uid, v_type, v_side, v_points, v_stake, v_details, v_before, v_hand_number);
  if m.status = 'finished' then
    v_events := v_events || private.log_event(m, v_uid, 'match_finished', m.winner,
      p_details => jsonb_build_object(
        'hands', m.hand_number - 1,
        'duration_seconds', extract(epoch from m.finished_at - m.started_at)::integer),
      p_hand_number => m.hand_number - 1);
  end if;

  return private.publish_match(m, v_events);
end;
$$;

-- ---------------------------------------------------------------------------
-- Quem marca
-- ---------------------------------------------------------------------------

create function private.change_scorer(m public.matches, p_actor uuid, p_to uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_from uuid := m.scorer_id;
  v_event bigint;
begin
  if v_from = p_to then
    return private.publish_match(m, '{}');
  end if;
  m.scorer_id := p_to;
  m := private.save_match(m);
  v_event := private.log_event(m, p_actor, 'scorer_changed',
    p_details => jsonb_build_object('from', v_from, 'to', p_to));
  return private.publish_match(m, array[v_event]);
end;
$$;

-- Quem está marcando entrega o placar para outra pessoa do grupo.
create function public.pass_scoring(p_match_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  m public.matches := private.lock_match(p_match_id, v_uid);
begin
  perform private.assert_live(m);
  if m.scorer_id <> v_uid then
    raise exception 'Só quem está marcando pode passar a marcação.' using errcode = '42501', hint = 'not_scorer';
  end if;
  if private.member_role(m.group_id, p_user_id) is null then
    raise exception 'Essa pessoa não faz parte do grupo.' using errcode = 'P0001', hint = 'not_a_member';
  end if;
  return private.change_scorer(m, v_uid, p_user_id);
end;
$$;

-- Se o celular de quem marcava caiu, o jogo não para: quem está jogando, quem criou a partida
-- ou quem administra o grupo assume. Com a pessoa online, ninguém interfere.
create function public.claim_scoring(p_match_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  m public.matches := private.lock_match(p_match_id, v_uid);
begin
  perform private.assert_live(m);
  if m.scorer_id <> v_uid then
    if not (private.plays_in(m.id, v_uid) or m.leader_id = v_uid
            or private.is_group_admin(m.group_id, v_uid)) then
      raise exception 'Só quem está jogando pode assumir a marcação.' using errcode = '42501';
    end if;
    if private.member_role(m.group_id, m.scorer_id) is not null and private.is_online(m.scorer_id) then
      raise exception '% ainda está no aplicativo. Peça para passar a marcação.',
        private.player_name(m.scorer_id)
        using errcode = 'P0001', hint = 'scorer_online';
    end if;
  end if;
  return private.change_scorer(m, v_uid, v_uid);
end;
$$;

-- Quem saiu do grupo enquanto marcava uma partida em que não jogava devolve o placar para
-- quem a criou. Jogadores e quem criou não conseguem sair no meio da partida.
create function private.release_scoring(p_group_id uuid, p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  m public.matches;
begin
  for m in
    select * from public.matches
    where group_id = p_group_id and status = 'in_progress' and scorer_id = p_user_id
    for update
  loop
    perform private.change_scorer(m, p_user_id, m.leader_id);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cancelar
-- ---------------------------------------------------------------------------

create function public.cancel_match(p_match_id uuid, p_reason text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  m public.matches := private.lock_match(p_match_id, v_uid);
  v_event bigint;
begin
  perform private.assert_live(m);
  -- Partida esquecida prende quem estava jogando. Depois de duas horas parada, qualquer
  -- pessoa que está jogando pode encerrar.
  if not (m.leader_id = v_uid or m.scorer_id = v_uid or private.is_group_admin(m.group_id, v_uid)
          or (private.plays_in(m.id, v_uid) and m.updated_at < now() - interval '2 hours')) then
    raise exception 'Só quem criou a partida, o líder ou um admin do grupo pode cancelar.' using errcode = '42501';
  end if;

  m.status := 'cancelled';
  m.cancelled_at := now();
  m := private.save_match(m);
  v_event := private.log_event(m, v_uid, 'match_cancelled',
    p_details => jsonb_strip_nulls(jsonb_build_object('reason', left(private.clean_name(p_reason), 200))));
  return private.publish_match(m, array[v_event]);
end;
$$;

-- ---------------------------------------------------------------------------
-- Correção administrativa de partida encerrada
-- ---------------------------------------------------------------------------
-- p_mode:
--   score   corrige o placar final (uma dupla com 12, a outra com menos)
--   reopen  reabre a partida no ponto anterior ao último lance
--   void    anula a partida, que deixa de contar nas estatísticas

create function public.correct_match(
  p_match_id uuid,
  p_mode text,
  p_reason text,
  p_score_a integer default null,
  p_score_b integer default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  m public.matches;
  v_reason text := left(private.clean_name(p_reason), 200);
  v_details jsonb;
  v_type public.match_event_type;
  v_last public.match_events;
  v_events bigint[] := '{}';
begin
  -- Mesma ordem de travas de create_match: primeiro o grupo, depois a partida.
  if p_mode = 'reopen' then
    perform 1 from public.groups
    where id = (select group_id from public.matches where id = p_match_id) for update;
  end if;
  m := private.lock_match(p_match_id, v_uid);

  if not private.is_group_admin(m.group_id, v_uid) then
    raise exception 'Só o líder ou um admin do grupo pode corrigir uma partida encerrada.' using errcode = '42501';
  end if;
  if m.status <> 'finished' then
    raise exception 'Só dá para corrigir partidas encerradas.' using errcode = 'P0001';
  end if;
  if v_reason is null or char_length(v_reason) < 3 then
    raise exception 'Explique o motivo da correção. Ele fica registrado no histórico.' using errcode = 'P0001';
  end if;

  v_details := jsonb_build_object('reason', v_reason, 'from', jsonb_build_object('A', m.score_a, 'B', m.score_b));

  case p_mode
    when 'score' then
      if not coalesce((p_score_a = 12 and p_score_b between 0 and 11)
                   or (p_score_b = 12 and p_score_a between 0 and 11), false) then
        raise exception 'Uma dupla precisa ter 12 pontos e a outra, menos de 12.' using errcode = 'P0001';
      end if;
      if p_score_a = m.score_a and p_score_b = m.score_b then
        raise exception 'O placar informado é igual ao atual.' using errcode = 'P0001';
      end if;
      v_type := 'admin_score_corrected';
      m.score_a := p_score_a;
      m.score_b := p_score_b;
      m.winner := case when p_score_a = 12 then 'A' else 'B' end;

    when 'reopen' then
      perform private.assert_nobody_is_playing(
        m.group_id, array(select user_id from public.match_players where match_id = m.id), m.id);
      v_last := private.last_move(m.id);
      if v_last.id is null then
        raise exception 'Não há lance para voltar.' using errcode = 'P0001';
      end if;
      with undone as (
        update public.match_events set undone_at = now(), undone_by = v_uid
        where match_id = m.id and undone_at is null and (id = v_last.id or type = 'match_finished')
        returning id
      )
      select array_agg(id) into v_events from undone;
      v_type := 'admin_reopened';
      m := private.match_restore(m, v_last.state_before);
      m.status := 'in_progress';
      m.winner := null;
      m.finished_at := null;

    when 'void' then
      v_type := 'admin_voided';
      m.status := 'cancelled';
      m.winner := null;
      m.cancelled_at := now();

    else
      raise exception 'Correção desconhecida: %.', p_mode using errcode = 'P0001';
  end case;

  m := private.save_match(m);
  v_events := v_events || private.log_event(m, v_uid, v_type, m.winner, p_details => v_details);
  return private.publish_match(m, v_events);
end;
$$;

-- ---------------------------------------------------------------------------
-- Abrir uma partida
-- ---------------------------------------------------------------------------

create function public.get_match(p_match_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  m public.matches;
begin
  select * into m from public.matches where id = p_match_id;
  if m.id is null or private.member_role(m.group_id, v_uid) is null then
    return null;
  end if;

  return jsonb_build_object(
    'match', private.match_json(m),
    'group', (
      select jsonb_build_object('id', g.id, 'slug', g.slug, 'name', g.name, 'avatar_path', g.avatar_path)
      from public.groups g where g.id = m.group_id),
    'my_role', private.member_role(m.group_id, v_uid),
    -- O mesmo critério de claim_scoring: a tela só oferece assumir quando dá para assumir.
    'scorer_online', private.member_role(m.group_id, m.scorer_id) is not null and private.is_online(m.scorer_id),
    'seats', (
      select jsonb_agg(p.user_id order by p.seat) from public.match_players p where p.match_id = m.id),
    'people', (
      select jsonb_object_agg(p.id, jsonb_build_object(
        'id', p.id, 'tag', p.tag, 'display_name', p.display_name, 'avatar', p.avatar,
        'active', gm.left_at is null))
      from public.group_members gm join public.profiles p on p.id = gm.user_id
      where gm.group_id = m.group_id),
    'events', (
      select coalesce(jsonb_agg(private.event_json(e) order by e.seq), '[]'::jsonb)
      from public.match_events e where e.match_id = m.id)
  );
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
  public.create_match(uuid, uuid[], text, integer, uuid),
  public.match_action(uuid, integer, text, public.team_side, integer, integer, integer, integer),
  public.pass_scoring(uuid, uuid),
  public.claim_scoring(uuid),
  public.cancel_match(uuid, text),
  public.correct_match(uuid, text, text, integer, integer),
  public.get_match(uuid)
from public, anon, authenticated;

grant execute on function
  public.create_match(uuid, uuid[], text, integer, uuid),
  public.match_action(uuid, integer, text, public.team_side, integer, integer, integer, integer),
  public.pass_scoring(uuid, uuid),
  public.claim_scoring(uuid),
  public.cancel_match(uuid, text),
  public.correct_match(uuid, text, text, integer, integer),
  public.get_match(uuid)
to authenticated;
