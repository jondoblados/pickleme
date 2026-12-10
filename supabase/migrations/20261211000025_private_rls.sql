-- Security: turn on row-level security for the private tables that still had it off.
--
-- These tables live in the private schema and are only read or written through SECURITY DEFINER functions owned by
-- the table owner (postgres), plus the sign-up trigger and cron jobs that also run as postgres. No app role (anon,
-- authenticated, service_role) has any privilege on them, and the private schema is not exposed through the API.
-- So this changes nothing today: the table owner is not subject to RLS (it isn't forced), and with no policies every
-- other role is denied rows even if a grant were ever added by mistake. It closes the "RLS disabled" findings and
-- matches private.platform_admins, which already has RLS on.

alter table private.bootstrap_admins           enable row level security;
alter table private.invite_tokens              enable row level security;
alter table private.nea_areas                  enable row level security;
alter table private.nea_fetches                enable row level security;
alter table private.pending_signup_dismissals  enable row level security;
alter table private.verification_resends       enable row level security;
alter table private.weather_fetches            enable row level security;
