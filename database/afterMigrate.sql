-- Flyway runs this after every migration. It makes the key for the app: the role callnine_app.
-- This key is a guest's key, not the owner's, so the rule "see only your own clinic"
-- (clinic_isolation in V1) always works for it.
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'callnine_app') THEN
        CREATE ROLE callnine_app;
    END IF;
END $$;
ALTER ROLE callnine_app WITH LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD '${app_password}';
GRANT USAGE ON SCHEMA public TO callnine_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO callnine_app;
REVOKE ALL ON flyway_schema_history FROM callnine_app;
