-- Vale Doze · estrutura de dados
--
-- Princípios:
--   * todo dado de partida carrega o group_id, e chaves estrangeiras compostas impedem
--     que algo de um grupo aponte para outro;
--   * o placar vive em uma única linha (matches), protegida por CHECKs;
--   * o cliente só lê. Quem escreve são as funções transacionais das próximas migrations.

create extension if not exists unaccent with schema extensions;

create schema if not exists private;
comment on schema private is 'Funções e tabelas internas. Não é exposto pela API.';
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

create type public.group_role as enum ('owner', 'admin', 'member');
create type public.match_status as enum ('in_progress', 'finished', 'cancelled');
create type public.team_side as enum ('A', 'B');

-- normal: mão comum · eleven: mão de onze · iron: mão de ferro (11 a 11)
create type public.hand_kind as enum ('normal', 'eleven', 'iron');

create type public.match_event_type as enum (
  'match_started',
  'hand_won',
  'hand_fixed',
  'hand_tied',
  'trick_recorded',
  'raise_called',
  'raise_accepted',
  'raise_declined',
  'stake_set',
  'eleven_played',
  'eleven_folded',
  'point_removed',
  'score_set',
  'dealer_set',
  'undone',
  'scorer_changed',
  'match_finished',
  'match_cancelled',
  'admin_score_corrected',
  'admin_reopened',
  'admin_voided'
);

-- ---------------------------------------------------------------------------
-- Jogadores
-- ---------------------------------------------------------------------------

-- O avatar é um conjunto de peças (chapéu, bigode, sinal...). O banco confere só o formato:
-- a lista de peças vive no aplicativo e pode crescer sem migration.
create function private.is_avatar(p_avatar jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_avatar) = 'object' and (
    select count(*) between 1 and 16
      and bool_and(
        part.key ~ '^[a-z]{2,16}$'
        and jsonb_typeof(part.value) = 'string'
        and (part.value #>> '{}') ~ '^[a-z0-9-]{1,24}$')
    from jsonb_each(case when jsonb_typeof(p_avatar) = 'object' then p_avatar else '{}'::jsonb end) as part
  );
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  tag text not null unique,
  display_name text not null,
  avatar jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_tag_format check (tag ~ '^[a-z0-9_]{3,20}$'),
  constraint profiles_display_name_length
    check (display_name = btrim(display_name) and char_length(display_name) between 2 and 24),
  constraint profiles_avatar_shape check (avatar is null or private.is_avatar(avatar))
);
comment on table public.profiles is
  'Identidade pública do jogador. O login fica só no Supabase Auth e não aparece para ninguém.';
comment on column public.profiles.tag is 'Identificação única, exibida como @tag.';
comment on column public.profiles.avatar is 'Peças do truqueiro. Nulo: o aplicativo sorteia um a partir do id.';

-- Batimento usado pelo backend para saber quem está online. Fica fora de profiles
-- porque muda o tempo todo.
create table public.user_presence (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  online boolean not null default true,
  last_seen_at timestamptz not null default now()
) with (fillfactor = 70);

-- ---------------------------------------------------------------------------
-- Grupos
-- ---------------------------------------------------------------------------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  avatar_path text,
  created_by uuid not null references public.profiles (id),
  members_can_create_matches boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint groups_name_length check (name = btrim(name) and char_length(name) between 2 and 40),
  constraint groups_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint groups_avatar_is_own
    check (avatar_path ~ ('^groups/' || id::text || '/[A-Za-z0-9_-]+\.(webp|jpg|png)$'))
);
comment on column public.groups.slug is 'Identificador único e legível do grupo, usado nas URLs.';

-- Quem sai mantém a linha com left_at preenchido, para o histórico continuar íntegro.
create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.group_role not null default 'member',
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id) where left_at is null;
-- Todo grupo com gente dentro tem um líder. O índice garante que não há dois; a checagem no
-- fim de cada transação garante que não falta.
create unique index group_members_single_owner_idx
  on public.group_members (group_id) where role = 'owner' and left_at is null;

create function private.assert_group_has_leader()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.group_members
             where group_id = new.group_id and left_at is null)
    and not exists (select 1 from public.group_members
                    where group_id = new.group_id and left_at is null and role = 'owner') then
    raise exception 'Todo grupo precisa de um líder.' using errcode = '23514';
  end if;
  return null;
end;
$$;

create constraint trigger group_members_has_leader
  after insert or update on public.group_members
  deferrable initially deferred
  for each row execute function private.assert_group_has_leader();

create table public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  code text not null unique,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  uses integer not null default 0 check (uses >= 0),
  constraint group_invites_code_format check (code ~ '^[A-HJ-NP-Z2-9]{8}$')
);
create unique index group_invites_single_active_idx
  on public.group_invites (group_id) where revoked_at is null;
create index group_invites_created_by_idx on public.group_invites (created_by);

-- ---------------------------------------------------------------------------
-- Partidas
-- ---------------------------------------------------------------------------

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  number integer not null,
  name text,
  status public.match_status not null default 'in_progress',
  created_by uuid not null references public.profiles (id),
  leader_id uuid not null references public.profiles (id),
  scorer_id uuid not null references public.profiles (id),

  -- Placar
  score_a smallint not null default 0 check (score_a between 0 and 12),
  score_b smallint not null default 0 check (score_b between 0 and 12),
  winner public.team_side,

  -- Mãos já marcadas, em ordem: A3 é uma mão de 3 da dupla A, E é uma mão empatada, e = é
  -- um placar corrigido à mão, que fecha para ajuste o que veio antes dele.
  hands text[] not null default '{}' check (hands <@ array['E', '=',
    'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12',
    'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'B12']),

  -- Mão em andamento
  hand_number integer not null default 1 check (hand_number >= 1),
  first_dealer smallint not null default 0 check (first_dealer between 0 and 3),
  hand_kind public.hand_kind not null default 'normal',
  hand_stake smallint not null default 1 check (hand_stake in (1, 3, 6, 9, 12)),
  hand_tricks text[] not null default '{}'
    check (cardinality(hand_tricks) <= 2 and hand_tricks <@ array['A', 'B', 'E']),
  raise_by public.team_side,
  raise_to smallint check (raise_to in (3, 6, 9, 12)),
  raise_right public.team_side,
  eleven_accepted boolean not null default false,

  -- Controle de concorrência e de criação repetida
  version integer not null default 1,
  client_token uuid unique,

  started_at timestamptz not null default now(),
  finished_at timestamptz,
  cancelled_at timestamptz,
  updated_at timestamptz not null default now(),

  unique (group_id, number),
  unique (id, group_id),
  constraint matches_name_length check (name is null or char_length(name) between 1 and 40),
  constraint matches_raise_is_complete check ((raise_by is null) = (raise_to is null)),
  constraint matches_result_is_consistent check (
    case status
      when 'in_progress' then
        winner is null and finished_at is null and cancelled_at is null
        and score_a < 12 and score_b < 12
      when 'finished' then
        finished_at is not null and cancelled_at is null
        and ((winner = 'A' and score_a = 12 and score_b < 12)
          or (winner = 'B' and score_b = 12 and score_a < 12))
      when 'cancelled' then
        winner is null and cancelled_at is not null
    end
  )
);
comment on column public.matches.leader_id is 'Quem criou a partida. Pode cancelá-la.';
comment on column public.matches.scorer_id is
  'Única pessoa que marca os pontos. Começa sendo quem criou a partida; as outras só assistem.';
comment on column public.matches.hand_number is
  'Sai sempre da lista de mãos: corrigir, apagar ou trocar uma mão de dupla acerta a ordem sozinho.';
comment on column public.matches.first_dealer is
  'Cadeira do pé na mão 1. O pé de qualquer mão é (first_dealer + hand_number - 1) % 4, e o mão é a cadeira seguinte.';
comment on column public.matches.hand_tricks is 'Rodadas já jogadas na mão atual: A, B ou E (empate).';
comment on column public.matches.raise_right is 'Dupla que pode fazer o próximo aumento. Nulo: qualquer uma.';
comment on column public.matches.version is 'Sobe a cada mudança. O cliente envia a versão que viu.';

create index matches_live_idx on public.matches (group_id, started_at desc) where status = 'in_progress';
create index matches_finished_idx on public.matches (group_id, finished_at desc) where status = 'finished';
create index matches_created_by_idx on public.matches (created_by);
create index matches_leader_idx on public.matches (leader_id);
create index matches_scorer_idx on public.matches (scorer_id);

create table public.match_teams (
  match_id uuid not null,
  group_id uuid not null,
  side public.team_side not null,
  duo_key text not null,
  primary key (match_id, side),
  unique (match_id, duo_key),
  foreign key (match_id, group_id) references public.matches (id, group_id) on delete cascade
);
comment on column public.match_teams.duo_key is 'Os dois ids em ordem. Identifica a mesma dupla em qualquer partida.';
create index match_teams_duo_idx on public.match_teams (group_id, duo_key);

-- Cadeiras em volta da mesa, no sentido em que as cartas passam (para a direita):
-- 0 e 2 formam a dupla A, 1 e 3 a dupla B.
create table public.match_players (
  match_id uuid not null,
  group_id uuid not null,
  user_id uuid not null references public.profiles (id),
  side public.team_side not null,
  seat smallint not null check (seat between 0 and 3),
  -- Uma pessoa ocupa um único lugar por partida, e cada cadeira tem uma pessoa.
  primary key (match_id, user_id),
  unique (match_id, seat),
  constraint match_players_partners_face_each_other check ((side = 'A') = (seat % 2 = 0)),
  foreign key (match_id, group_id) references public.matches (id, group_id) on delete cascade,
  foreign key (match_id, side) references public.match_teams (match_id, side) on delete cascade,
  -- Só participa quem é (ou foi) do grupo.
  constraint match_players_belong_to_group foreign key (group_id, user_id)
    references public.group_members (group_id, user_id) deferrable initially deferred
);
create index match_players_user_idx on public.match_players (user_id, match_id);
create index match_players_group_user_idx on public.match_players (group_id, user_id);
create index match_players_side_idx on public.match_players (match_id, side);

-- Linha do tempo e auditoria. Nada aqui é apagado: desfazer marca o evento e grava outro.
create table public.match_events (
  id bigint generated always as identity primary key,
  match_id uuid not null,
  group_id uuid not null,
  seq integer not null,
  type public.match_event_type not null,
  actor_id uuid references public.profiles (id) on delete set null,
  side public.team_side,
  points smallint,
  stake smallint,
  hand_number integer,
  score_a smallint not null,
  score_b smallint not null,
  details jsonb not null default '{}'::jsonb,
  undoable boolean not null default false,
  state_before jsonb,
  undone_at timestamptz,
  undone_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (match_id, seq),
  foreign key (match_id, group_id) references public.matches (id, group_id) on delete cascade
);
create index match_events_actor_idx on public.match_events (actor_id);
create index match_events_undone_by_idx on public.match_events (undone_by);
-- Um resultado por partida, garantido pelo banco.
create unique index match_events_single_result_idx
  on public.match_events (match_id) where type = 'match_finished' and undone_at is null;

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger groups_touch before update on public.groups
  for each row execute function private.touch_updated_at();
create trigger matches_touch before update on public.matches
  for each row execute function private.touch_updated_at();
