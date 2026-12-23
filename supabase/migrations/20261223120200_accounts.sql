-- Vale Doze · contas e perfis
--
-- Cadastro só com login e senha. O Supabase Auth identifica contas por e-mail, então cada
-- login vira um endereço interno no domínio reservado .invalid (RFC 2606), que nunca recebe
-- mensagens. A senha vai direto para o Supabase Auth, que guarda apenas o hash.
--
-- O cadastro passa pela Edge Function "cadastro", que pede um bilhete aqui e cria a conta
-- com a API de administração. Sem bilhete válido, nenhuma conta nasce, nem pela rota
-- pública de cadastro do Auth.

create table private.signup_tickets (
  id uuid primary key default gen_random_uuid(),
  login text not null,
  ip_hash text not null,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index signup_tickets_ip_idx on private.signup_tickets (ip_hash, created_at);

create function private.login_email(p_login text)
returns text
language sql
immutable
set search_path = ''
as $$
  select p_login || '@jogadores.valedoze.invalid';
$$;

create function private.is_login_free(p_login text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_login ~ '^[a-z0-9_]{3,20}$'
    and not exists (select 1 from auth.users where email = private.login_email(p_login));
$$;

create function private.is_tag_free(p_tag text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_tag ~ '^[a-z0-9_]{3,20}$'
    and p_tag <> all (array[
      'admin', 'administrador', 'ajuda', 'moderador', 'root', 'sistema', 'suporte',
      'valedoze', 'vale_doze', 'null', 'undefined'
    ])
    and not exists (select 1 from public.profiles where tag = p_tag);
$$;

-- Usada pelo formulário para avisar na hora se o login está livre.
create function public.login_available(p_login text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_login_free(lower(btrim(p_login)));
$$;

-- ---------------------------------------------------------------------------
-- Cadastro
-- ---------------------------------------------------------------------------

-- Só a Edge Function (service_role) chama.
create function public.begin_signup(p_login text, p_ip_hash text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket uuid;
begin
  delete from private.signup_tickets where created_at < now() - interval '1 day';

  if not private.is_login_free(p_login) then
    raise exception 'Esse login já está em uso.' using errcode = 'P0001', hint = 'login_taken';
  end if;

  -- Folga para uma turma inteira se cadastrar no mesmo Wi-Fi.
  if (select count(*) from private.signup_tickets
      where ip_hash = p_ip_hash and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Muitos cadastros a partir desta rede. Tente de novo mais tarde.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;

  insert into private.signup_tickets (login, ip_hash)
  values (p_login, p_ip_hash)
  returning id into v_ticket;

  return v_ticket;
end;
$$;

create function private.guard_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update private.signup_tickets
  set used_at = now()
  where id::text = new.raw_user_meta_data ->> 'ticket'
    and used_at is null
    and created_at > now() - interval '5 minutes'
    and private.login_email(login) = new.email;

  if not found then
    raise exception 'O cadastro só pode ser feito pelo aplicativo.' using errcode = '42501';
  end if;

  new.raw_user_meta_data := new.raw_user_meta_data - 'ticket';
  return new;
end;
$$;

-- O perfil nasce junto com a conta. A tag começa igual ao login e, se já for de outra
-- pessoa, ganha quatro dígitos. Depois dá para trocar.
create function private.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_login text := split_part(new.email, '@', 1);
  v_tag text := v_login;
begin
  loop
    if private.is_tag_free(v_tag) then
      insert into public.profiles (id, tag, display_name)
      values (new.id, v_tag, v_login)
      on conflict (tag) do nothing;
      exit when found;
    end if;
    v_tag := left(v_login, 16) || lpad(floor(random() * 10000)::integer::text, 4, '0');
  end loop;
  return new;
end;
$$;

-- O endereço interno é a chave de login. Trocá-lo deixaria a pessoa sem acesso.
create function private.guard_user_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email
    or (coalesce(new.email_change, '') <> ''
        and new.email_change is distinct from old.email_change) then
    raise exception 'O endereço interno da conta não pode ser alterado.' using errcode = '42501';
  end if;
  -- O Auth regrava os metadados logo depois de criar a conta. O bilhete já foi gasto.
  new.raw_user_meta_data := new.raw_user_meta_data - 'ticket';
  return new;
end;
$$;

create trigger vale_doze_guard_new_user
  before insert on auth.users
  for each row execute function private.guard_new_user();

create trigger vale_doze_create_profile
  after insert on auth.users
  for each row execute function private.create_profile_for_new_user();

create trigger vale_doze_guard_user_update
  before update of email, email_change, raw_user_meta_data on auth.users
  for each row execute function private.guard_user_update();

-- ---------------------------------------------------------------------------
-- Perfil
-- ---------------------------------------------------------------------------

create function private.require_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'Entre na sua conta para continuar.' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create function private.clean_name(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')), '');
$$;

create function public.tag_available(p_tag text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_tag_free(t.tag)
    or exists (select 1 from public.profiles where id = (select auth.uid()) and profiles.tag = t.tag)
  from (select lower(ltrim(btrim(p_tag), '@')) as tag) t;
$$;

create function public.update_profile(p_display_name text, p_tag text, p_avatar jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_name text := private.clean_name(p_display_name);
  v_tag text := lower(ltrim(btrim(coalesce(p_tag, '')), '@'));
  v_profile public.profiles;
begin
  if v_name is null or char_length(v_name) not between 2 and 24 then
    raise exception 'O apelido precisa ter de 2 a 24 caracteres.' using errcode = 'P0001', hint = 'invalid_name';
  end if;
  if v_tag !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'O nome de usuário precisa ter de 3 a 20 letras minúsculas, números ou _.'
      using errcode = 'P0001', hint = 'invalid_tag';
  end if;
  if not public.tag_available(v_tag) then
    raise exception 'O nome de usuário @% já é de outra pessoa.', v_tag using errcode = 'P0001', hint = 'tag_taken';
  end if;
  if p_avatar is not null and not private.is_avatar(p_avatar) then
    raise exception 'Não deu para salvar esse avatar.' using errcode = 'P0001', hint = 'invalid_avatar';
  end if;

  update public.profiles
  set display_name = v_name, tag = v_tag, avatar = coalesce(p_avatar, avatar)
  where id = v_uid
  returning * into v_profile;

  -- Quem divide grupo vê o nome e o avatar novos sem recarregar.
  perform private.notify_group(gm.group_id, 'members', jsonb_build_object('updated', v_uid))
  from public.group_members gm where gm.user_id = v_uid and gm.left_at is null;

  return jsonb_build_object('id', v_profile.id, 'tag', v_profile.tag,
    'display_name', v_profile.display_name, 'avatar', v_profile.avatar);
exception
  when unique_violation then
    raise exception 'O nome de usuário @% já é de outra pessoa.', v_tag using errcode = 'P0001', hint = 'tag_taken';
end;
$$;

-- ---------------------------------------------------------------------------

revoke execute on function
  private.login_email(text),
  private.is_login_free(text),
  private.is_tag_free(text),
  private.guard_new_user(),
  private.create_profile_for_new_user(),
  private.guard_user_update(),
  private.require_user(),
  private.clean_name(text),
  public.login_available(text),
  public.begin_signup(text, text),
  public.tag_available(text),
  public.update_profile(text, text, jsonb)
from public, anon, authenticated;

grant execute on function public.login_available(text) to anon, authenticated;
grant execute on function public.begin_signup(text, text) to service_role;
grant execute on function
  public.tag_available(text),
  public.update_profile(text, text, jsonb)
to authenticated;
