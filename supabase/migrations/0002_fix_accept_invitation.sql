-- Fix: accepting an invite changed the profile role even when the user was already a member
-- (e.g. a manager opening their own share link). Now the role only changes when the user
-- actually joins. Safe to run after 0001.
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

revoke all on function public.accept_invitation(uuid, text) from public, anon;
grant execute on function public.accept_invitation(uuid, text) to authenticated;
