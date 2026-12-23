-- Vale Doze · estatísticas
--
-- Tudo é calculado na hora, a partir das partidas encerradas. Não há contador guardado
-- que possa divergir do histórico: encerrou, corrigiu ou anulou, o ranking já reflete.

-- ---------------------------------------------------------------------------
-- Resultado de cada jogador em cada partida, e o acumulado por grupo
-- ---------------------------------------------------------------------------

create view public.player_match_results
with (security_invoker = true)
as
select
  m.group_id,
  m.id as match_id,
  m.finished_at,
  mp.user_id,
  mp.side,
  mp.side = m.winner as won,
  case mp.side when 'A' then m.score_a else m.score_b end as points_for,
  case mp.side when 'A' then m.score_b else m.score_a end as points_against,
  mt.duo_key
from public.matches m
join public.match_players mp on mp.match_id = m.id
join public.match_teams mt on mt.match_id = m.id and mt.side = mp.side
where m.status = 'finished';

create view public.player_statistics
with (security_invoker = true)
as
select
  group_id,
  user_id,
  count(*)::integer as matches,
  count(*) filter (where won)::integer as wins,
  count(*) filter (where not won)::integer as losses,
  sum(points_for)::integer as points,
  sum(points_against)::integer as points_against,
  round(100.0 * count(*) filter (where won) / count(*), 1) as win_rate,
  max(finished_at) as last_match_at
from public.player_match_results
group by group_id, user_id;

revoke all on public.player_match_results, public.player_statistics from anon, authenticated;
grant select on public.player_match_results, public.player_statistics to authenticated;

-- ---------------------------------------------------------------------------
-- Resumo de um conjunto de partidas
-- ---------------------------------------------------------------------------

create function private.player_stats(p_match_ids uuid[])
returns table (
  user_id uuid,
  matches integer,
  wins integer,
  losses integer,
  points integer,
  points_against integer,
  win_rate numeric,
  best_win_streak integer,
  worst_loss_streak integer,
  current_streak integer,
  form text[],
  -- Daqui para baixo, a matéria-prima dos atributos da carta do jogador.
  recent_matches integer,
  recent_wins integer,
  close_matches integer,
  close_wins integer,
  partners integer,
  partner_rate numeric,
  raises integer,
  raises_won integer,
  raises_faced integer,
  raises_held integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with ordered as (
    select
      r.*,
      row_number() over (partition by r.user_id order by r.finished_at, r.match_id)
        - row_number() over (partition by r.user_id, r.won order by r.finished_at, r.match_id) as island,
      row_number() over (partition by r.user_id order by r.finished_at desc, r.match_id desc) as recency
    from public.player_match_results r
    where r.match_id = any (p_match_ids)
  ),
  streaks as (
    select o.user_id, o.won, count(*)::integer as length, min(o.recency) as recency
    from ordered o
    group by o.user_id, o.won, o.island
  ),
  streak_summary as (
    select
      s.user_id,
      coalesce(max(s.length) filter (where s.won), 0) as best_win,
      coalesce(max(s.length) filter (where not s.won), 0) as worst_loss,
      -- Positivo: vitórias seguidas. Negativo: derrotas seguidas.
      max(case when s.won then s.length else -s.length end) filter (where s.recency = 1) as current
    from streaks s
    group by s.user_id
  ),
  -- Aproveitamento com cada parceiro. O +1/+2 evita 0% ou 100% por causa de uma partida só.
  partnerships as (
    select mine.user_id, count(*) as together, count(*) filter (where mine.won) as won
    from ordered mine
    join ordered partner
      on partner.match_id = mine.match_id and partner.side = mine.side and partner.user_id <> mine.user_id
    group by mine.user_id, partner.user_id
  ),
  partner_summary as (
    select p.user_id, count(*)::integer as partners, round(avg((p.won + 1.0) / (p.together + 2.0)), 4) as rate
    from partnerships p
    group by p.user_id
  ),
  -- Pedidos de truco para cima, por dupla em cada partida, e quantos fizeram a outra correr.
  calls as (
    select e.match_id, e.side,
      count(*) filter (where e.type = 'raise_called') as called,
      count(*) filter (where e.type = 'raise_declined') as won
    from public.match_events e
    where e.match_id = any (p_match_ids) and e.undone_at is null
      and e.type in ('raise_called', 'raise_declined')
    group by e.match_id, e.side
  ),
  call_summary as (
    select
      o.user_id,
      coalesce(sum(own.called), 0)::integer as called,
      coalesce(sum(own.won), 0)::integer as won,
      coalesce(sum(theirs.called), 0)::integer as faced,
      coalesce(sum(theirs.called - theirs.won), 0)::integer as held
    from ordered o
    left join calls own on own.match_id = o.match_id and own.side = o.side
    left join calls theirs on theirs.match_id = o.match_id and theirs.side <> o.side
    group by o.user_id
  )
  select
    o.user_id,
    count(*)::integer,
    count(*) filter (where o.won)::integer,
    count(*) filter (where not o.won)::integer,
    sum(o.points_for)::integer,
    sum(o.points_against)::integer,
    round(100.0 * count(*) filter (where o.won) / count(*), 1),
    max(s.best_win),
    max(s.worst_loss),
    max(s.current),
    array_agg(case when o.won then 'V' else 'D' end order by o.recency) filter (where o.recency <= 5),
    count(*) filter (where o.recency <= 10)::integer,
    count(*) filter (where o.recency <= 10 and o.won)::integer,
    -- Partida apertada: quem perdeu fez pelo menos nove.
    count(*) filter (where least(o.points_for, o.points_against) >= 9)::integer,
    count(*) filter (where least(o.points_for, o.points_against) >= 9 and o.won)::integer,
    max(p.partners),
    max(p.rate),
    max(c.called),
    max(c.won),
    max(c.faced),
    max(c.held)
  from ordered o
  join streak_summary s on s.user_id = o.user_id
  join partner_summary p on p.user_id = o.user_id
  join call_summary c on c.user_id = o.user_id
  group by o.user_id;
$$;

create function private.duo_stats(p_match_ids uuid[])
returns table (
  duo_key text,
  players uuid[],
  matches integer,
  wins integer,
  losses integer,
  points integer,
  win_rate numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.duo_key,
    array[split_part(t.duo_key, ':', 1)::uuid, split_part(t.duo_key, ':', 2)::uuid],
    count(*)::integer,
    count(*) filter (where t.side = m.winner)::integer,
    count(*) filter (where t.side <> m.winner)::integer,
    sum(case t.side when 'A' then m.score_a else m.score_b end)::integer,
    round(100.0 * count(*) filter (where t.side = m.winner) / count(*), 1)
  from public.matches m
  join public.match_teams t on t.match_id = m.id
  where m.id = any (p_match_ids) and m.status = 'finished'
  group by t.duo_key;
$$;

create function private.match_results(p_match_ids uuid[], p_limit integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(r.item order by r.finished_at desc, r.id desc), '[]'::jsonb)
  from (
    select m.id, m.finished_at, jsonb_build_object(
      'id', m.id,
      'group_id', m.group_id,
      'number', m.number,
      'name', m.name,
      'finished_at', m.finished_at,
      'score_a', m.score_a,
      'score_b', m.score_b,
      'winner', m.winner,
      'a', (select jsonb_agg(p.user_id order by p.seat) from public.match_players p
            where p.match_id = m.id and p.side = 'A'),
      'b', (select jsonb_agg(p.user_id order by p.seat) from public.match_players p
            where p.match_id = m.id and p.side = 'B')
    ) as item
    from public.matches m
    where m.id = any (p_match_ids) and m.status = 'finished'
    order by m.finished_at desc, m.id desc
    limit p_limit
  ) r;
$$;

create function private.people_json(p_user_ids uuid[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(p.id, jsonb_build_object(
    'id', p.id, 'tag', p.tag, 'display_name', p.display_name, 'avatar', p.avatar)),
    '{}'::jsonb)
  from public.profiles p where p.id = any (p_user_ids);
$$;

-- ---------------------------------------------------------------------------
-- Dashboard do grupo
-- ---------------------------------------------------------------------------

create function public.group_dashboard(
  p_group_id uuid,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_player uuid default null,
  p_duo text default null,
  p_last integer default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'America/Sao_Paulo';
  v_ids uuid[];
begin
  if private.member_role(p_group_id, auth.uid()) is null then
    return null;
  end if;

  select coalesce(array_agg(f.id), '{}') into v_ids
  from (
    select m.id
    from public.matches m
    where m.group_id = p_group_id
      and m.status = 'finished'
      and (p_from is null or m.finished_at >= p_from)
      and (p_to is null or m.finished_at < p_to)
      and (p_player is null or exists (
        select 1 from public.match_players x where x.match_id = m.id and x.user_id = p_player))
      and (p_duo is null or exists (
        select 1 from public.match_teams x where x.match_id = m.id and x.duo_key = p_duo))
    order by m.finished_at desc, m.id desc
    limit p_last
  ) f;

  return jsonb_build_object(
    'totals', (
      select jsonb_build_object(
        'matches', count(*),
        'points', coalesce(sum(m.score_a + m.score_b), 0),
        'avg_duration_seconds', round(avg(extract(epoch from m.finished_at - m.started_at))),
        'live', (select count(*) from public.matches l
                 where l.group_id = p_group_id and l.status = 'in_progress'))
      from public.matches m where m.id = any (v_ids)),
    'players', (
      select coalesce(jsonb_agg(to_jsonb(s) order by s.wins desc, s.win_rate desc, s.points desc), '[]'::jsonb)
      from private.player_stats(v_ids) s),
    'duos', (
      select coalesce(jsonb_agg(to_jsonb(d) order by d.wins desc, d.win_rate desc, d.points desc), '[]'::jsonb)
      from private.duo_stats(v_ids) d),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'matches', d.matches) order by d.day), '[]'::jsonb)
      from (
        select (m.finished_at at time zone v_tz)::date as day, count(*) as matches
        from public.matches m where m.id = any (v_ids) group by 1
      ) d),
    'player_daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', d.user_id, 'day', d.day, 'wins', d.wins, 'losses', d.losses) order by d.day, d.user_id), '[]'::jsonb)
      from (
        select r.user_id, (r.finished_at at time zone v_tz)::date as day,
          count(*) filter (where r.won) as wins, count(*) filter (where not r.won) as losses
        from public.player_match_results r where r.match_id = any (v_ids) group by 1, 2
      ) d),
    'results', private.match_results(v_ids, 300),
    'people', private.people_json(array(
      select user_id from public.group_members where group_id = p_group_id))
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Perfil do jogador
-- ---------------------------------------------------------------------------
-- Só entram partidas de grupos em que quem consulta participa.

create function public.player_profile(p_tag text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_player public.profiles;
  v_ids uuid[];
begin
  select * into v_player from public.profiles
  where tag = lower(ltrim(btrim(p_tag), '@'))
    and id in (select private.visible_profile_ids());
  if v_player.id is null then
    return null;
  end if;

  select coalesce(array_agg(r.match_id), '{}') into v_ids
  from public.player_match_results r
  where r.user_id = v_player.id and r.group_id in (select private.my_group_ids());

  return jsonb_build_object(
    'player', jsonb_build_object(
      'id', v_player.id, 'tag', v_player.tag, 'display_name', v_player.display_name,
      'avatar', v_player.avatar, 'created_at', v_player.created_at),
    'overall', (select to_jsonb(s) from private.player_stats(v_ids) s where s.user_id = v_player.id),
    'groups', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'group', jsonb_build_object('id', g.id, 'slug', g.slug, 'name', g.name, 'avatar_path', g.avatar_path),
        'active', gm.left_at is null,
        'stats', to_jsonb(s)) order by s.matches desc nulls last, g.name), '[]'::jsonb)
      from public.group_members gm
      join public.groups g on g.id = gm.group_id
      left join lateral (
        select ps.* from private.player_stats(array(
          select r.match_id from public.player_match_results r
          where r.user_id = v_player.id and r.group_id = g.id)) ps
        where ps.user_id = v_player.id
      ) s on true
      where gm.user_id = v_player.id
        and gm.group_id in (select private.my_group_ids())
        and (gm.left_at is null or s.matches is not null)),
    'partners', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', x.partner_id, 'matches', x.matches, 'wins', x.wins,
        'win_rate', round(100.0 * x.wins / x.matches, 1)) order by x.wins desc, x.matches), '[]'::jsonb)
      from (
        select partner.user_id as partner_id, count(*) as matches, count(*) filter (where mine.won) as wins
        from public.player_match_results mine
        join public.player_match_results partner
          on partner.match_id = mine.match_id and partner.side = mine.side and partner.user_id <> mine.user_id
        where mine.user_id = v_player.id and mine.match_id = any (v_ids)
        group by partner.user_id
      ) x),
    -- O retrospecto entre quem consulta e o jogador, como rivais e como dupla.
    'versus', case when v_player.id <> auth.uid() then (
      select jsonb_build_object(
        'against', jsonb_build_object(
          'matches', count(*) filter (where mine.side <> theirs.side),
          'wins', count(*) filter (where mine.side <> theirs.side and mine.won)),
        'together', jsonb_build_object(
          'matches', count(*) filter (where mine.side = theirs.side),
          'wins', count(*) filter (where mine.side = theirs.side and mine.won)))
      from public.player_match_results mine
      join public.player_match_results theirs on theirs.match_id = mine.match_id
      where mine.user_id = auth.uid() and theirs.user_id = v_player.id and mine.match_id = any (v_ids)
    ) end,
    'results', private.match_results(v_ids, 120),
    'people', private.people_json(array(
      select distinct p.user_id from public.match_players p where p.match_id = any (v_ids)
      union select v_player.id))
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
  public.group_dashboard(uuid, timestamptz, timestamptz, uuid, text, integer),
  public.player_profile(text)
from public, anon, authenticated;
grant execute on function
  public.group_dashboard(uuid, timestamptz, timestamptz, uuid, text, integer),
  public.player_profile(text)
to authenticated;
