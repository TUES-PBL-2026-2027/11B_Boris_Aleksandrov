-- The first staff login runs the setup wizard until this is true.
ALTER TABLE clinics ADD COLUMN onboarded boolean NOT NULL DEFAULT false;
