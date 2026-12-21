-- Demo data for presentations: patients, a filled calendar around today, calls and callback tasks.
-- Not a Flyway migration (only V*.sql are), so tests start from an empty schedule.
-- psql logs in as the database owner, a superuser, so row-level security does not hide rows here.
-- Run with ./scripts/demo-data.sh. Safe to run again: it removes and rebuilds only its own rows,
-- which are marked by the +35970000 phone prefix and the demo- conversation id.
BEGIN;
-- The clinic works in Sofia time; plain dates and times below are read in it.
SET LOCAL TIME ZONE 'Europe/Sofia';

DELETE FROM tasks WHERE clinic_id = 1 AND callback_phone LIKE '+35970000%';
DELETE FROM calls WHERE clinic_id = 1 AND conversation_id LIKE 'demo-%';
DELETE FROM appointments WHERE clinic_id = 1
  AND patient_id IN (SELECT patient_id FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%');
DELETE FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%';

INSERT INTO patients (clinic_id, full_name, phone)
SELECT 1, n, '+35970000' || lpad(i::text, 3, '0')
FROM unnest(ARRAY[
  'Maria Georgieva', 'Ivan Popov', 'Elena Nikolova', 'Georgi Dimitrov', 'Sofia Kostova',
  'Nikolay Todorov', 'Viktoria Angelova', 'Petar Stoyanov', 'Daniela Hristova', 'Kalin Vasilev',
  'Radostina Ilieva', 'Martin Kolev', 'Teodora Marinova', 'Stefan Petkov', 'Yana Atanasova',
  'Hristo Ivanov', 'Mila Yordanova', 'Boris Mihaylov', 'Desislava Pavlova', 'Aleksandar Ruse',
  'Nadezhda Koleva', 'Simeon Genchev', 'Gergana Dobreva', 'Viktor Nenov'
]) WITH ORDINALITY AS t(n, i);

-- Candidate visits from last week to three weeks ahead. Each doctor gets a day of start times that
-- never overlap each other; a fixed pattern leaves about a quarter of them free, so the calendar
-- still shows open times. Only times inside the doctor's working hours and services they offer.
WITH slots(t, service) AS (VALUES
  (time '09:00', 'Преглед'), (time '09:30', 'Почистване'), (time '10:45', 'Преглед'), (time '11:15', 'Преглед'),
  (time '13:00', 'Почистване'), (time '14:15', 'Преглед'), (time '15:00', 'Почистване'), (time '16:15', 'Преглед')),
days AS (
  SELECT d::date AS day
  FROM generate_series(date_trunc('week', current_date) - interval '7 days',
                       date_trunc('week', current_date) + interval '27 days', interval '1 day') d),
people AS (
  SELECT array_agg(patient_id ORDER BY patient_id) AS ids FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%'),
candidates AS (
  SELECT p.practitioner_id, s.service_id,
         day + sl.t AS starts, day + sl.t + make_interval(mins => s.duration_minutes) AS ends,
         row_number() OVER (ORDER BY day, p.practitioner_id, sl.t) AS n
  FROM days
  CROSS JOIN slots sl
  JOIN services s ON s.clinic_id = 1 AND s.name = sl.service
  JOIN practitioners p ON p.clinic_id = 1
  JOIN service_practitioners sp
    ON sp.clinic_id = 1 AND sp.practitioner_id = p.practitioner_id AND sp.service_id = s.service_id
  WHERE (extract(doy FROM day)::int + p.practitioner_id * 3 + extract(hour FROM sl.t)::int) % 4 <> 0
    AND EXISTS (SELECT 1 FROM working_hours w
                WHERE w.clinic_id = 1 AND w.practitioner_id = p.practitioner_id
                  AND w.day_of_week = extract(isodow FROM day)
                  AND w.start_time <= sl.t AND w.end_time >= sl.t + make_interval(mins => s.duration_minutes))
    AND NOT EXISTS (SELECT 1 FROM breaks b
                WHERE b.clinic_id = 1 AND b.practitioner_id = p.practitioner_id
                  AND b.day_of_week = extract(isodow FROM day)
                  AND b.start_time < sl.t + make_interval(mins => s.duration_minutes) AND b.end_time > sl.t))
INSERT INTO appointments (clinic_id, reference, patient_id, practitioner_id, service_id, starts_at, ends_at, status)
SELECT 1,
       lpad(((abs(hashtext('demo-' || n))::bigint * 7919 + n) % 10000000000)::text, 10, '0'),
       people.ids[1 + (n * 7) % cardinality(people.ids)],
       practitioner_id, service_id, starts, ends,
       CASE
         WHEN starts < now() THEN CASE WHEN n % 11 = 0 THEN 'cancelled' ELSE 'completed' END
         WHEN n % 5 = 0 THEN 'pending'
         WHEN n % 13 = 0 THEN 'cancelled'
         ELSE 'confirmed'
       END
FROM candidates, people
-- A real booking already in that time wins; the demo visit is skipped.
ON CONFLICT DO NOTHING;

-- One phone call behind most demo bookings, made one to six days before the visit, never in the future.
INSERT INTO calls (clinic_id, conversation_id, caller_phone, caller_patient_id, appointment_id,
                   started_at, ended_at)
SELECT 1, 'demo-' || a.appointment_id, p.phone, p.patient_id, a.appointment_id,
       c.at, c.at + make_interval(secs => 45 + (a.appointment_id * 53) % 240)
FROM appointments a
JOIN patients p ON p.clinic_id = 1 AND p.patient_id = a.patient_id AND p.phone LIKE '+35970000%'
CROSS JOIN LATERAL (
  SELECT (a.starts_at::date - (1 + a.appointment_id % 6) + time '07:30'
          + make_interval(mins => (a.appointment_id * 37) % 840))::timestamptz AS at) c
WHERE a.appointment_id % 4 <> 0 AND c.at < now();

INSERT INTO tasks (clinic_id, kind, callback_phone, description, completed_at) VALUES
  (1, 'callback', '+35970000002', 'Ivan Popov asks whether a crown can be done in one visit.', NULL),
  (1, 'callback', '+35970000011', 'Radostina Ilieva wants a price for whitening before booking.', NULL),
  (1, 'callback', '+35970000016', 'Hristo Ivanov has swelling after an extraction. Call back today.', NULL),
  (1, 'callback', '+35970000020', 'Aleksandar Ruse needs an invoice for his last cleaning.', now()),
  (1, 'callback', '+35970000007', 'Viktoria Angelova asked if her daughter can come to the same visit.', now());

-- Demo numbers are not real patients: mark their visits as reminded so no SMS is ever sent to them.
UPDATE appointments SET reminded_at = now()
WHERE clinic_id = 1 AND patient_id IN (SELECT patient_id FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%');

COMMIT;
