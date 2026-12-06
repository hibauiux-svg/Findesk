-- FinDesk: check that the onboarding database is set up correctly.
-- Supabase → SQL Editor → paste → Run. Every row should say ✅.
with
t as (select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'),
p as (select tablename, count(*) n from pg_policies where schemaname = 'public' group by tablename),
f as (select p.proname, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public')
select check_name, case when ok then '✅' else '❌' end as status, detail from (
  select 1 o, 'Table: ' || x as check_name, exists (select 1 from t where relname = x) ok,
         case when exists (select 1 from t where relname = x) then 'exists' else 'missing — run 0001_onboarding.sql' end detail
  from unnest(array['profiles', 'organizations', 'organization_members', 'invitations']) x
  union all
  select 2, 'Security (RLS) on ' || x, coalesce((select relrowsecurity from t where relname = x), false),
         case when coalesce((select relrowsecurity from t where relname = x), false) then 'on' else 'OFF — data is not protected' end
  from unnest(array['profiles', 'organizations', 'organization_members', 'invitations']) x
  union all
  select 3, 'Policies on ' || x.t, coalesce((select n from p where tablename = x.t), 0) >= x.need,
         coalesce((select n from p where tablename = x.t), 0) || ' found, ' || x.need || ' expected'
  from (values ('profiles', 2), ('organizations', 2), ('organization_members', 1), ('invitations', 3)) x(t, need)
  union all
  select 3, 'App access to ' || x.t,
         to_regclass('public.' || x.t) is not null and has_table_privilege('authenticated', to_regclass('public.' || x.t), x.priv),
         case when to_regclass('public.' || x.t) is not null and has_table_privilege('authenticated', to_regclass('public.' || x.t), x.priv)
              then 'logged-in users can ' || lower(x.priv) else 'missing — run 0003_table_access.sql' end
  from (values ('profiles', 'UPDATE'), ('organizations', 'SELECT'), ('organization_members', 'SELECT'), ('invitations', 'INSERT')) x(t, priv)
  union all
  select 4, 'Function: ' || x, exists (select 1 from f where proname = x),
         case when exists (select 1 from f where proname = x) then 'exists' else 'missing' end
  from unnest(array['handle_new_user', 'is_org_member', 'is_org_admin', 'create_organization', 'get_invitation', 'accept_invitation']) x
  union all
  select 5, 'Latest fix in accept_invitation', exists (select 1 from f where proname = 'accept_invitation' and prosrc like '%v_joined%'),
         case when exists (select 1 from f where proname = 'accept_invitation' and prosrc like '%v_joined%') then 'up to date'
              else 'old version — run 0002_fix_accept_invitation.sql' end
  union all
  select 6, 'Trigger: new user → profile', exists (select 1 from pg_trigger where tgname = 'on_auth_user_created' and not tgisinternal),
         case when exists (select 1 from pg_trigger where tgname = 'on_auth_user_created' and not tgisinternal) then 'exists' else 'missing' end
  union all
  select 7, 'Invite page works before sign-up',
         coalesce(has_function_privilege('anon', to_regprocedure('public.get_invitation(uuid)'), 'execute'), false),
         'visitors can read an invite by its link'
  union all
  select 8, 'Logged-out visitors can’t create organizations',
         to_regprocedure('public.create_organization(text,text,text,text,text,text,text,boolean,text)') is not null
         and not coalesce(has_function_privilege('anon', to_regprocedure('public.create_organization(text,text,text,text,text,text,text,boolean,text)'), 'execute'), true),
         'blocked for anonymous visitors'
  union all
  select 9, 'Every user has a profile',
         case when to_regclass('public.profiles') is null then false
              else (xpath('/row/c/text()', query_to_xml('select count(*) c from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)', false, true, '')))[1]::text = '0' end,
         case when to_regclass('public.profiles') is null then 'profiles table missing'
              else (select count(*) from auth.users) || ' users, ' || (xpath('/row/c/text()', query_to_xml('select count(*) c from public.profiles', false, true, '')))[1]::text || ' profiles' end
) r order by o, check_name;
