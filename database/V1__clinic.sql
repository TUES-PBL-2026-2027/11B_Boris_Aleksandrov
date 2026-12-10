CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE clinics (
    id integer PRIMARY KEY,
    name text NOT NULL,
    approval_required boolean NOT NULL DEFAULT false
);

CREATE TABLE patients (
    id serial PRIMARY KEY,
    clinic_id integer NOT NULL REFERENCES clinics,
    name text NOT NULL,
    phone text NOT NULL,
    UNIQUE (clinic_id, id),
    UNIQUE (clinic_id, phone)
);
CREATE TABLE practitioners (
    id serial PRIMARY KEY,
    clinic_id integer NOT NULL REFERENCES clinics,
    name text NOT NULL,
    UNIQUE (clinic_id, id)
);
CREATE TABLE services (
    id serial PRIMARY KEY,
    clinic_id integer NOT NULL REFERENCES clinics,
    name text NOT NULL,
    minutes integer NOT NULL CHECK (minutes BETWEEN 5 AND 480),
    UNIQUE (clinic_id, id)
);
CREATE TABLE service_practitioners (
    clinic_id integer NOT NULL,
    practitioner_id integer NOT NULL,
    service_id integer NOT NULL,
    PRIMARY KEY (clinic_id, practitioner_id, service_id),
    FOREIGN KEY (clinic_id, practitioner_id) REFERENCES practitioners(clinic_id, id) ON DELETE CASCADE,
    FOREIGN KEY (clinic_id, service_id) REFERENCES services(clinic_id, id) ON DELETE CASCADE
);
-- Two intervals on the same day leave a lunch break between them.
CREATE TABLE working_hours (
    id serial PRIMARY KEY,
    clinic_id integer NOT NULL,
    practitioner_id integer NOT NULL,
    weekday integer NOT NULL CHECK (weekday BETWEEN 1 AND 7),
    opens time NOT NULL,
    closes time NOT NULL CHECK (closes > opens),
    FOREIGN KEY (clinic_id, practitioner_id) REFERENCES practitioners(clinic_id, id) ON DELETE CASCADE
);
CREATE TABLE appointments (
    id serial PRIMARY KEY,
    clinic_id integer NOT NULL REFERENCES clinics,
    reference text NOT NULL CHECK (reference ~ '^[0-9]{10}$'),
    UNIQUE (clinic_id, reference),
    patient_id integer NOT NULL,
    practitioner_id integer NOT NULL,
    service_id integer NOT NULL,
    starts timestamp NOT NULL,
    ends timestamp NOT NULL CHECK (ends > starts),
    status text NOT NULL CHECK (status IN ('pending','confirmed','cancelled')),
    FOREIGN KEY (clinic_id, patient_id) REFERENCES patients(clinic_id, id),
    FOREIGN KEY (clinic_id, practitioner_id) REFERENCES practitioners(clinic_id, id),
    FOREIGN KEY (clinic_id, service_id) REFERENCES services(clinic_id, id),
    EXCLUDE USING gist (clinic_id WITH =, practitioner_id WITH =, tsrange(starts, ends, '[)') WITH &&)
        WHERE (status <> 'cancelled')
);
CREATE INDEX appointments_day ON appointments (clinic_id, starts);
CREATE TABLE calls (
    id serial PRIMARY KEY,
    clinic_id integer NOT NULL REFERENCES clinics,
    conversation_id text NOT NULL,
    received_at timestamptz NOT NULL,
    seconds integer NOT NULL CHECK (seconds >= 0),
    UNIQUE (clinic_id, conversation_id)
);
CREATE TABLE tasks (
    id serial PRIMARY KEY,
    clinic_id integer NOT NULL REFERENCES clinics,
    phone text NOT NULL,
    note text NOT NULL,
    done boolean NOT NULL DEFAULT false
);
CREATE TABLE faq_items (
    id serial PRIMARY KEY,
    clinic_id integer NOT NULL REFERENCES clinics,
    question text NOT NULL,
    answer text NOT NULL
);
