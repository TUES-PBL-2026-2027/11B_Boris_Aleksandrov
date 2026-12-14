-- Flyway runs this after every migration. The app logs in as callnine_app: not the owner, not a
-- superuser and without BYPASSRLS, so the clinic_isolation rules of V1 always apply to it.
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
