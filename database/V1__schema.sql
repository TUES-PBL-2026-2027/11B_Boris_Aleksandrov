-- Flyway runs this file once, inside one transaction.
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TYPE time_range AS RANGE (subtype = time);

CREATE TABLE clinics (
    clinic_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL CHECK (btrim(name) <> ''),
    requires_confirmation boolean NOT NULL DEFAULT false,
    -- Added for the app: the setup wizard shows until this is true.
    onboarded boolean NOT NULL DEFAULT false
);

CREATE TABLE employees (
    clinic_id integer REFERENCES clinics (clinic_id) ON DELETE RESTRICT,
    employee_id integer GENERATED ALWAYS AS IDENTITY,
    full_name text NOT NULL CHECK (btrim(full_name) <> ''),
    email text NOT NULL CHECK (email = lower(btrim(email)) AND position('@' IN email) > 1),
    password_hash text NOT NULL CHECK (
        password_hash ~ '^\$2[aby]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$'
    ),
    role text NOT NULL CHECK (role IN ('admin', 'receptionist')),
    is_active boolean NOT NULL DEFAULT true,
    PRIMARY KEY (clinic_id, employee_id),
    UNIQUE (clinic_id, email)
);

CREATE TABLE patients (
    clinic_id integer REFERENCES clinics (clinic_id) ON DELETE RESTRICT,
    patient_id integer GENERATED ALWAYS AS IDENTITY,
    full_name text NOT NULL CHECK (btrim(full_name) <> ''),
    phone text NOT NULL CHECK (btrim(phone) <> ''),
    PRIMARY KEY (clinic_id, patient_id)
);

CREATE TABLE practitioners (
    clinic_id integer REFERENCES clinics (clinic_id) ON DELETE RESTRICT,
    practitioner_id integer GENERATED ALWAYS AS IDENTITY,
    full_name text NOT NULL CHECK (btrim(full_name) <> ''),
    PRIMARY KEY (clinic_id, practitioner_id)
);

CREATE TABLE services (
    clinic_id integer REFERENCES clinics (clinic_id) ON DELETE RESTRICT,
    service_id integer GENERATED ALWAYS AS IDENTITY,
    name text NOT NULL CHECK (btrim(name) <> ''),
    duration_minutes smallint NOT NULL CHECK (duration_minutes > 0),
    PRIMARY KEY (clinic_id, service_id),
    UNIQUE (clinic_id, name)
);

CREATE TABLE service_practitioners (
    clinic_id integer,
    practitioner_id integer,
    service_id integer,
    PRIMARY KEY (clinic_id, practitioner_id, service_id),
    FOREIGN KEY (clinic_id, practitioner_id)
        REFERENCES practitioners (clinic_id, practitioner_id) ON DELETE RESTRICT,
    FOREIGN KEY (clinic_id, service_id)
        REFERENCES services (clinic_id, service_id) ON DELETE RESTRICT
);

CREATE TABLE working_hours (
    clinic_id integer,
    practitioner_id integer,
    day_of_week smallint CHECK (day_of_week BETWEEN 1 AND 7),
    start_time time NOT NULL,
    end_time time NOT NULL,
    PRIMARY KEY (clinic_id, practitioner_id, day_of_week),
    FOREIGN KEY (clinic_id, practitioner_id)
        REFERENCES practitioners (clinic_id, practitioner_id) ON DELETE RESTRICT,
    CHECK (start_time < end_time)
);

CREATE TABLE breaks (
    clinic_id integer,
    practitioner_id integer,
    day_of_week smallint,
    start_time time,
    end_time time NOT NULL,
    PRIMARY KEY (clinic_id, practitioner_id, day_of_week, start_time),
    FOREIGN KEY (clinic_id, practitioner_id, day_of_week)
        REFERENCES working_hours (clinic_id, practitioner_id, day_of_week) ON DELETE RESTRICT,
    CHECK (start_time < end_time),
    CONSTRAINT breaks_no_overlap EXCLUDE USING gist (
        clinic_id WITH =, practitioner_id WITH =, day_of_week WITH =,
        time_range(start_time, end_time, '[)') WITH &&
    )
);

CREATE TABLE appointments (
    clinic_id integer,
    appointment_id integer GENERATED ALWAYS AS IDENTITY,
    patient_id integer NOT NULL,
    practitioner_id integer NOT NULL,
    service_id integer NOT NULL,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'cancelled', 'rescheduled', 'completed')),
    confirmed_by integer,
    rescheduled_from_id integer,
    -- Added for the app: the code the patient quotes by phone; a moved visit keeps it.
    reference text NOT NULL CHECK (reference ~ '^[0-9]{10}$'),
    -- Added for the app: when the SMS reminder was sent; NULL means not yet.
    reminded_at timestamptz,
    PRIMARY KEY (clinic_id, appointment_id),
    FOREIGN KEY (clinic_id, patient_id)
        REFERENCES patients (clinic_id, patient_id) ON DELETE RESTRICT,
    FOREIGN KEY (clinic_id, practitioner_id, service_id)
        REFERENCES service_practitioners (clinic_id, practitioner_id, service_id) ON DELETE RESTRICT,
    FOREIGN KEY (clinic_id, confirmed_by)
        REFERENCES employees (clinic_id, employee_id) ON DELETE RESTRICT,
    FOREIGN KEY (clinic_id, rescheduled_from_id)
        REFERENCES appointments (clinic_id, appointment_id) ON DELETE RESTRICT,
    UNIQUE (clinic_id, rescheduled_from_id),
    CHECK (rescheduled_from_id <> appointment_id),
    CHECK (status <> 'pending' OR confirmed_by IS NULL),
    CHECK (isfinite(starts_at) AND isfinite(ends_at) AND starts_at < ends_at),
    -- И чакащата заявка заема интервала до решението на служител.
    CONSTRAINT appointments_no_overlap EXCLUDE USING gist (
        clinic_id WITH =, practitioner_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
    ) WHERE (status IN ('pending', 'confirmed'))
);

CREATE TABLE calls (
    clinic_id integer REFERENCES clinics (clinic_id) ON DELETE RESTRICT,
    call_id integer GENERATED ALWAYS AS IDENTITY,
    caller_phone text,
    caller_patient_id integer,
    appointment_id integer,
    started_at timestamptz NOT NULL DEFAULT now(),
    ended_at timestamptz,
    summary text,
    -- Added for the app: ElevenLabs conversation id, so a webhook delivered twice is stored once.
    conversation_id text,
    PRIMARY KEY (clinic_id, call_id),
    UNIQUE (clinic_id, conversation_id),
    FOREIGN KEY (clinic_id, caller_patient_id)
        REFERENCES patients (clinic_id, patient_id) ON DELETE RESTRICT,
    FOREIGN KEY (clinic_id, appointment_id)
        REFERENCES appointments (clinic_id, appointment_id) ON DELETE RESTRICT,
    CHECK (ended_at >= started_at)
);

CREATE TABLE tasks (
    clinic_id integer REFERENCES clinics (clinic_id) ON DELETE RESTRICT,
    task_id integer GENERATED ALWAYS AS IDENTITY,
    kind text NOT NULL CHECK (kind IN ('callback', 'administrative')),
    description text NOT NULL CHECK (btrim(description) <> ''),
    callback_phone text,
    call_id integer,
    patient_id integer,
    appointment_id integer,
    assigned_to integer,
    created_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,
    PRIMARY KEY (clinic_id, task_id),
    FOREIGN KEY (clinic_id, call_id)
        REFERENCES calls (clinic_id, call_id) ON DELETE RESTRICT,
    FOREIGN KEY (clinic_id, patient_id)
        REFERENCES patients (clinic_id, patient_id) ON DELETE RESTRICT,
    FOREIGN KEY (clinic_id, appointment_id)
        REFERENCES appointments (clinic_id, appointment_id) ON DELETE RESTRICT,
    FOREIGN KEY (clinic_id, assigned_to)
        REFERENCES employees (clinic_id, employee_id) ON DELETE RESTRICT,
    CHECK (kind <> 'callback' OR (callback_phone IS NOT NULL AND btrim(callback_phone) <> '')),
    CHECK (completed_at >= created_at)
);

CREATE TABLE faq_items (
    clinic_id integer REFERENCES clinics (clinic_id) ON DELETE RESTRICT,
    faq_id integer GENERATED ALWAYS AS IDENTITY,
    question text NOT NULL CHECK (btrim(question) <> ''),
    answer text NOT NULL CHECK (btrim(answer) <> ''),
    PRIMARY KEY (clinic_id, faq_id),
    UNIQUE (clinic_id, question)
);

CREATE INDEX patients_phone_idx ON patients (clinic_id, phone);
CREATE INDEX service_practitioners_service_idx ON service_practitioners (clinic_id, service_id);
CREATE INDEX appointments_patient_idx ON appointments (clinic_id, patient_id, starts_at);
-- Added for the app: one active code per clinic; the rescheduled rows of a chain share it.
CREATE UNIQUE INDEX appointments_reference_idx ON appointments (clinic_id, reference)
    WHERE status <> 'rescheduled';
CREATE INDEX appointments_calendar_idx ON appointments (clinic_id, practitioner_id, starts_at);
CREATE INDEX calls_history_idx ON calls (clinic_id, started_at);
CREATE INDEX calls_patient_idx ON calls (clinic_id, caller_patient_id, started_at);
CREATE INDEX calls_appointment_idx ON calls (clinic_id, appointment_id);
CREATE INDEX tasks_call_idx ON tasks (clinic_id, call_id);
CREATE INDEX tasks_open_idx ON tasks (clinic_id, assigned_to, created_at) WHERE completed_at IS NULL;

-- Едно и също правило за достъп важи за всички таблици.
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'clinics', 'employees', 'patients', 'practitioners', 'services',
        'service_practitioners', 'working_hours', 'breaks', 'appointments',
        'calls', 'tasks', 'faq_items'
    ] LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
        EXECUTE format($policy$
            CREATE POLICY clinic_isolation ON %I
            USING (clinic_id = NULLIF(current_setting('app.clinic_id', true), '')::integer)
        $policy$, t);
    END LOOP;
END $$;

CREATE POLICY keep_appointments ON appointments AS RESTRICTIVE FOR DELETE USING (false);
CREATE POLICY keep_calls ON calls AS RESTRICTIVE FOR DELETE USING (false);
