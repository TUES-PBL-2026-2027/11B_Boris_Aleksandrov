CREATE EXTENSION IF NOT EXISTS pgcrypto;
ALTER TABLE appointments ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
    ADD COLUMN by_ai boolean NOT NULL DEFAULT false;
GRANT USAGE ON SCHEMA public TO callnine_app;
GRANT SELECT, INSERT, UPDATE ON clinics, practitioners, patients, services, appointments,
    working_hours, breaks, service_practitioners, calls, tasks, faq_items TO callnine_app;
GRANT DELETE ON working_hours, breaks, service_practitioners TO callnine_app;
GRANT SELECT ON employees TO callnine_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO callnine_app;
