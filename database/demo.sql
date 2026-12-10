-- Demo data for presentations: patients, a filled calendar around today, calls and callback tasks.
-- Not a Flyway migration (only V*.sql are), so tests start from an empty schedule.
-- Run with ./scripts/demo-data.sh. Safe to run again: it removes and rebuilds only its own rows,
-- which are marked by the +35970000 phone prefix and the demo- conversation id.
BEGIN;

DELETE FROM appointments WHERE clinic_id = 1
  AND patient_id IN (SELECT id FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%');
DELETE FROM calls WHERE clinic_id = 1 AND conversation_id LIKE 'demo-%';
DELETE FROM tasks WHERE clinic_id = 1 AND phone LIKE '+35970000%';
DELETE FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%';

INSERT INTO patients (clinic_id, name, phone)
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
  (time '09:00', 'Check-up'), (time '09:30', 'Cleaning'), (time '10:45', 'Check-up'), (time '11:15', 'Check-up'),
  (time '13:00', 'Cleaning'), (time '14:15', 'Check-up'), (time '15:00', 'Cleaning'), (time '16:15', 'Check-up')),
days AS (
  SELECT d::date AS day
  FROM generate_series(date_trunc('week', current_date) - interval '7 days',
                       date_trunc('week', current_date) + interval '27 days', interval '1 day') d),
people AS (
  SELECT array_agg(id ORDER BY id) AS ids FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%'),
candidates AS (
  SELECT p.id AS practitioner_id, s.id AS service_id,
         day + sl.t AS starts, day + sl.t + make_interval(mins => s.minutes) AS ends,
         row_number() OVER (ORDER BY day, p.id, sl.t) AS n
  FROM days
  CROSS JOIN slots sl
  JOIN services s ON s.clinic_id = 1 AND s.name = sl.service
  JOIN practitioners p ON p.clinic_id = 1
  JOIN service_practitioners sp ON sp.clinic_id = 1 AND sp.practitioner_id = p.id AND sp.service_id = s.id
  WHERE (extract(doy FROM day)::int + p.id * 3 + extract(hour FROM sl.t)::int) % 4 <> 0
    AND EXISTS (SELECT 1 FROM working_hours w
                WHERE w.clinic_id = 1 AND w.practitioner_id = p.id
                  AND w.weekday = extract(isodow FROM day)
                  AND w.opens <= sl.t AND w.closes >= sl.t + make_interval(mins => s.minutes)))
INSERT INTO appointments (clinic_id, reference, patient_id, practitioner_id, service_id, starts, ends, status)
SELECT 1,
       lpad(((abs(hashtext('demo-' || n))::bigint * 7919 + n) % 10000000000)::text, 10, '0'),
       people.ids[1 + (n * 7) % cardinality(people.ids)],
       practitioner_id, service_id, starts, ends,
       CASE
         WHEN starts < now() THEN CASE WHEN n % 11 = 0 THEN 'cancelled' ELSE 'confirmed' END
         WHEN n % 5 = 0 THEN 'pending'
         WHEN n % 13 = 0 THEN 'cancelled'
         ELSE 'confirmed'
       END
FROM candidates, people
-- A real booking already in that time wins; the demo visit is skipped.
ON CONFLICT DO NOTHING;

-- One phone call behind most demo bookings, made one to six days before the visit, never in the future.
INSERT INTO calls (clinic_id, conversation_id, received_at, seconds)
SELECT 1, 'demo-' || a.id, c.at, 45 + (a.id * 53) % 240
FROM appointments a
JOIN patients p ON p.clinic_id = 1 AND p.id = a.patient_id AND p.phone LIKE '+35970000%'
CROSS JOIN LATERAL (
  SELECT a.starts::date - (1 + a.id % 6) + time '07:30' + make_interval(mins => (a.id * 37) % 840) AS at) c
WHERE a.id % 4 <> 0 AND c.at < now();

INSERT INTO tasks (clinic_id, phone, note, done) VALUES
  (1, '+35970000002', 'Ivan Popov asks whether a crown can be done in one visit.', false),
  (1, '+35970000011', 'Radostina Ilieva wants a price for whitening before booking.', false),
  (1, '+35970000016', 'Hristo Ivanov has swelling after an extraction. Call back today.', false),
  (1, '+35970000020', 'Aleksandar Ruse needs an invoice for his last cleaning.', true),
  (1, '+35970000007', 'Viktoria Angelova asked if her daughter can come to the same visit.', true);

-- Demo numbers are not real patients: mark their visits as reminded so no SMS is ever sent to them.
UPDATE appointments SET reminded_at = now()
WHERE clinic_id = 1 AND patient_id IN (SELECT id FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%');

COMMIT;
