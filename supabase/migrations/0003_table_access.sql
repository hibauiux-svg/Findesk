-- Fix: "permission denied for table ..." during onboarding.
-- Newer Supabase projects don't automatically give the app access to new tables.
-- This grants logged-in users access to the onboarding tables. Row level security still
-- limits every query to the user's own profile and organization. Safe to run more than once.
grant usage on schema public to anon, authenticated;

grant select, update on public.profiles to authenticated;              -- read teammates, edit own profile
grant select, update on public.organizations to authenticated;         -- read own org, admins edit it
grant select on public.organization_members to authenticated;          -- see who is on the team
grant select, insert, update on public.invitations to authenticated;   -- admins send and revoke invites

-- Organizations and memberships are only created through these functions:
grant execute on function public.create_organization(text, text, text, text, text, text, text, boolean, text) to authenticated;
grant execute on function public.accept_invitation(uuid, text) to authenticated;
grant execute on function public.get_invitation(uuid) to anon, authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_org_admin(uuid) to authenticated;
