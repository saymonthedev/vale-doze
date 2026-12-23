-- Quem lidera o grupo apaga partidas: uma, algumas ou o histórico inteiro.
--
-- Apagar é diferente de anular. Anulada, a partida deixa de contar, mas continua existindo com
-- o registro dela. Apagada, ela some. Ranking, gráficos, perfis e cartas saem sempre das
-- partidas que existem, então tudo fica como se ela nunca tivesse acontecido.

-- Quem apagou, quando e qual era o resultado. Não aparece no aplicativo: serve para responder
-- "cadê aquela partida?" e para refazer o resultado de uma que foi apagada por engano.
create table private.erased_matches (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  match_id uuid not null,
  erased_by uuid references public.profiles (id) on delete set null,
  erased_at timestamptz not null default now(),
  result jsonb not null
);
create index erased_matches_group_idx on private.erased_matches (group_id);
create index erased_matches_erased_by_idx on private.erased_matches (erased_by);
alter table private.erased_matches enable row level security;

-- O que as duas funções de baixo têm em comum. Quem chama já travou o grupo e as partidas, e já
-- conferiu que nenhuma está em andamento.
create function private.erase(p_group_id uuid, p_match_ids uuid[], p_by uuid, p_all boolean)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_erased integer;
begin
  insert into private.erased_matches (group_id, match_id, erased_by, result)
  select m.group_id, m.id, p_by, jsonb_build_object(
    'number', m.number,
    'name', m.name,
    'status', m.status,
    'score_a', m.score_a,
    'score_b', m.score_b,
    'winner', m.winner,
    'hands', m.hands,
    'scorer_id', m.scorer_id,
    'started_at', m.started_at,
    'finished_at', m.finished_at,
    'seats', (select jsonb_agg(p.user_id order by p.seat) from public.match_players p where p.match_id = m.id))
  from public.matches m
  where m.group_id = p_group_id and m.id = any (p_match_ids);

  -- Duplas, lances e placar vão junto.
  delete from public.matches where group_id = p_group_id and id = any (p_match_ids);
  get diagnostics v_erased = row_count;

  -- Quem está com o ranking aberto vê os números mudarem na hora, e fica sabendo por quê.
  if v_erased > 0 then
    perform private.notify_group(p_group_id, 'group', jsonb_build_object(
      'erased', v_erased, 'all', p_all, 'by', p_by, 'by_name', private.player_name(p_by)));
  end if;
  return v_erased;
end;
$$;

-- Apaga as partidas escolhidas e diz quantas foram. As que já não existem são ignoradas.
create function public.erase_matches(p_group_id uuid, p_match_ids uuid[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  -- Mesma ordem de travas do resto: primeiro o grupo, depois as partidas.
  perform 1 from public.groups where id = p_group_id for update;
  perform private.require_role(p_group_id, v_uid, array['owner']::public.group_role[]);
  perform 1 from public.matches where group_id = p_group_id and id = any (p_match_ids) order by id for update;

  if exists (
    select 1 from public.matches
    where group_id = p_group_id and id = any (p_match_ids) and status = 'in_progress'
  ) then
    raise exception 'Essa partida ainda está em andamento. Termine ou cancele antes de apagar.'
      using errcode = 'P0001', hint = 'live_match';
  end if;

  return private.erase(p_group_id, p_match_ids, v_uid, false);
end;
$$;

-- Apaga todas as partidas que já terminaram. Pede o nome do grupo, como em delete_group.
create function public.erase_history(p_group_id uuid, p_name text)
returns integer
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
    raise exception 'O nome não confere. Digite "%" para apagar o histórico.', v_group.name
      using errcode = 'P0001', hint = 'name_mismatch';
  end if;

  -- A partida em andamento fica: ela ainda não é histórico.
  perform 1 from public.matches where group_id = p_group_id order by id for update;
  return private.erase(
    p_group_id,
    array(select id from public.matches where group_id = p_group_id and status <> 'in_progress'),
    v_uid, true);
end;
$$;

revoke execute on function private.erase(uuid, uuid[], uuid, boolean) from public, anon, authenticated;
revoke execute on function public.erase_matches(uuid, uuid[]), public.erase_history(uuid, text) from public, anon;
grant execute on function public.erase_matches(uuid, uuid[]), public.erase_history(uuid, text) to authenticated;
