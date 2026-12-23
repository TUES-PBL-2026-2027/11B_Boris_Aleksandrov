-- Third normal form: a moved visit used to repeat its code on the old and the new row, so the patient
-- depended on the code and not only on the key. Now one row holds the code and it is a key itself.
-- The old rows are still found through rescheduled_from_id.
ALTER TABLE appointments ALTER COLUMN reference DROP NOT NULL;
UPDATE appointments SET reference = NULL WHERE status = 'rescheduled';
DROP INDEX appointments_reference_idx;
ALTER TABLE appointments
    ADD CONSTRAINT appointments_reference_key UNIQUE (clinic_id, reference),
    ADD CONSTRAINT appointments_reference_holder CHECK ((status = 'rescheduled') = (reference IS NULL));

-- A task about a visit already has its patient through the visit, so it must not store one again.
UPDATE tasks SET patient_id = NULL WHERE appointment_id IS NOT NULL;
ALTER TABLE tasks
    ADD CONSTRAINT tasks_one_way_to_patient CHECK (appointment_id IS NULL OR patient_id IS NULL);
