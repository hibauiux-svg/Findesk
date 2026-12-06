-- FinDesk onboarding schema: profiles, organizations, members, invitations.
-- Run once in Supabase: Dashboard → SQL Editor → paste → Run.

-- ---------- Tables ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  email       text,
  role        text check (role in ('Business Owner', 'Finance Manager', 'CAs and auditors', 'Accountant', 'Team head', 'CA', 'Auditor')),
  created_at  timestamptz not null default now()
);

create table if not exists public.organizations (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  type            text,
  industry        text,
  country         text,
  state           text,
  currency        text not null default 'INR Indian Rupee',
  financial_year  text,
  gst_registered  boolean not null default false,
  gstin           text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  created_by      uuid not null references auth.users (id),
  created_at      timestamptz not null default now()
);

create table if not exists public.organization_members (
  org_id      uuid not null references public.organizations (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        text not null,
  is_admin    boolean not null default false,  -- owner / finance manager / CA: can invite and approve
  created_at  timestamptz not null default now(),
  primary key (org_id, user_id)
);

create table if not exists public.invitations (
  id           uuid primary key default gen_random_uuid(),
  token        uuid not null unique default gen_random_uuid(),
  org_id       uuid not null references public.organizations (id) on delete cascade,
  email        text,              -- null = shareable link anyone can use
  role         text not null default 'Accountant',
  invited_by   uuid not null references auth.users (id),
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  created_at   timestamptz not null default now(),
  accepted_at  timestamptz,
  accepted_by  uuid references auth.users (id)
);
create index if not exists invitations_org_idx on public.invitations (org_id);

-- ---------- Profile row for every new user ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Helpers (security definer avoids RLS recursion) ----------
create or replace function public.is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members where org_id = p_org and user_id = auth.uid());
$$;

create or replace function public.is_org_admin(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members where org_id = p_org and user_id = auth.uid() and is_admin);
$$;

-- ---------- Row level security ----------
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.invitations enable row level security;

drop policy if exists "read own or teammates' profile" on public.profiles;
create policy "read own or teammates' profile" on public.profiles for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from organization_members a join organization_members b on a.org_id = b.org_id
    where a.user_id = auth.uid() and b.user_id = profiles.id));

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "members read their organization" on public.organizations;
create policy "members read their organization" on public.organizations for select to authenticated
  using (public.is_org_member(id));

drop policy if exists "admins update their organization" on public.organizations;
create policy "admins update their organization" on public.organizations for update to authenticated
  using (public.is_org_admin(id)) with check (public.is_org_admin(id));

drop policy if exists "members read the member list" on public.organization_members;
create policy "members read the member list" on public.organization_members for select to authenticated
  using (public.is_org_member(org_id));

drop policy if exists "admins read invitations" on public.invitations;
create policy "admins read invitations" on public.invitations for select to authenticated
  using (public.is_org_admin(org_id));

drop policy if exists "admins create invitations" on public.invitations;
create policy "admins create invitations" on public.invitations for insert to authenticated
  with check (public.is_org_admin(org_id) and invited_by = auth.uid());

drop policy if exists "admins revoke invitations" on public.invitations;
create policy "admins revoke invitations" on public.invitations for update to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- Organizations and memberships are only created through the functions below.

-- ---------- Onboarding functions ----------
-- Step 3: create the organization and make the creator its admin.
create or replace function public.create_organization(
  p_name text, p_type text, p_industry text, p_country text, p_state text,
  p_currency text, p_financial_year text, p_gst_registered boolean, p_gstin text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_role text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select coalesce(role, 'Finance Manager') into v_role from profiles where id = auth.uid();
  insert into organizations (name, type, industry, country, state, currency, financial_year, gst_registered, gstin, created_by)
  values (p_name, nullif(p_type, ''), nullif(p_industry, ''), nullif(p_country, ''), nullif(p_state, ''),
          coalesce(nullif(p_currency, ''), 'INR Indian Rupee'), nullif(p_financial_year, ''),
          coalesce(p_gst_registered, false), case when p_gst_registered then upper(nullif(p_gstin, '')) end, auth.uid())
  returning id into v_org;
  insert into organization_members (org_id, user_id, role, is_admin) values (v_org, auth.uid(), v_role, true);
  return v_org;
end $$;

-- Invite page: anyone holding the link can see who invited them (works before sign-up).
create or replace function public.get_invitation(p_token uuid)
returns table (org_name text, inviter_name text, inviter_role text, email text, role text, status text)
language sql stable security definer set search_path = public as $$
  select o.name, p.full_name, m.role, i.email, i.role, i.status
  from invitations i
  join organizations o on o.id = i.org_id
  left join profiles p on p.id = i.invited_by
  left join organization_members m on m.org_id = i.org_id and m.user_id = i.invited_by
  where i.token = p_token;
$$;

-- Invite page, after sign-up: join the organization with the role the manager chose.
create or replace function public.accept_invitation(p_token uuid, p_full_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_inv invitations; v_email text; v_joined boolean;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into v_inv from invitations where token = p_token for update;
  if not found or v_inv.status = 'revoked' then raise exception 'This invite link is not valid'; end if;
  select email into v_email from auth.users where id = auth.uid();
  if v_inv.email is not null then
    if lower(v_inv.email) <> lower(v_email) then raise exception 'This invite was sent to a different email address'; end if;
    if v_inv.status = 'accepted' and v_inv.accepted_by <> auth.uid() then raise exception 'This invite was already used'; end if;
  end if;
  insert into organization_members (org_id, user_id, role, is_admin)
  values (v_inv.org_id, auth.uid(), v_inv.role, v_inv.role in ('Finance Manager', 'Business Owner', 'CA'))
  on conflict (org_id, user_id) do nothing;
  v_joined := found;  -- false when the user was already a member
  if v_joined then
    update profiles set role = v_inv.role, full_name = coalesce(nullif(p_full_name, ''), full_name) where id = auth.uid();
  end if;
  if v_inv.email is not null and v_inv.status <> 'accepted' then
    update invitations set status = 'accepted', accepted_at = now(), accepted_by = auth.uid() where id = v_inv.id;
  end if;
  return v_inv.org_id;
end $$;

-- ---------- Grants ----------
-- Newer Supabase projects don't give the app access to new tables automatically.
-- Row level security above still limits every query to the user's own data.
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, update on public.organizations to authenticated;
grant select on public.organization_members to authenticated;
grant select, insert, update on public.invitations to authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_org_admin(uuid) to authenticated;
revoke all on function public.create_organization(text, text, text, text, text, text, text, boolean, text) from public, anon;
grant execute on function public.create_organization(text, text, text, text, text, text, text, boolean, text) to authenticated;
grant execute on function public.get_invitation(uuid) to anon, authenticated;
revoke all on function public.accept_invitation(uuid, text) from public, anon;
grant execute on function public.accept_invitation(uuid, text) to authenticated;
