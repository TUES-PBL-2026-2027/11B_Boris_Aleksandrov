-- Demo data for presentations: staff, patients, a filled calendar around today, calls, tasks and FAQ.
-- Every person here is invented.
-- Not a Flyway migration (only V*.sql are), so tests start from an empty schedule.
-- psql logs in as the database owner, a superuser, so row-level security does not hide rows here.
-- Run with ./scripts/demo-data.sh. Safe to run again: it removes and rebuilds only its own rows,
-- which are marked by the +35970000 phone prefix, the demo- conversation id and @demo.callnine.local.
BEGIN;
-- The clinic works in Sofia time; plain dates and times below are read in it.
SET LOCAL TIME ZONE 'Europe/Sofia';

DELETE FROM tasks WHERE clinic_id = 1 AND callback_phone LIKE '+35970000%';
DELETE FROM calls WHERE clinic_id = 1 AND conversation_id LIKE 'demo-%';
DELETE FROM appointments WHERE clinic_id = 1
  AND patient_id IN (SELECT patient_id FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%');
DELETE FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%';
DELETE FROM employees WHERE clinic_id = 1 AND email LIKE '%@demo.callnine.local';

-- Receptionists who confirmed visits. Nobody can sign in as them: the password is random and forgotten.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
INSERT INTO employees (clinic_id, full_name, email, password_hash, role)
SELECT 1, name, email, crypt(gen_random_uuid()::text, gen_salt('bf', 10)), 'receptionist'
FROM (VALUES ('Силвия Маркова', 'silvia@demo.callnine.local'),
             ('Димитър Лазаров', 'dimitar@demo.callnine.local')) AS t(name, email);

INSERT INTO patients (clinic_id, full_name, phone)
SELECT 1, n, '+35970000' || lpad(i::text, 3, '0')
FROM unnest(ARRAY[
  'Мария Георгиева', 'Иван Попов', 'Елена Николова', 'Георги Димитров', 'София Костова',
  'Николай Тодоров', 'Виктория Ангелова', 'Петър Стоянов', 'Даниела Христова', 'Калин Василев',
  'Радостина Илиева', 'Мартин Колев', 'Теодора Маринова', 'Стефан Петков', 'Яна Атанасова',
  'Христо Иванов', 'Мила Йорданова', 'Борис Михайлов', 'Десислава Павлова', 'Александър Русев',
  'Надежда Колева', 'Симеон Генчев', 'Гергана Добрева', 'Виктор Ненов'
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

-- Two out of three confirmed visits were confirmed by a receptionist; the rest were booked directly.
UPDATE appointments a SET confirmed_by = e.employee_id
FROM (SELECT employee_id, row_number() OVER (ORDER BY employee_id) - 1 AS n
      FROM employees WHERE clinic_id = 1 AND email LIKE '%@demo.callnine.local') e
WHERE a.clinic_id = 1 AND a.status = 'confirmed' AND a.appointment_id % 3 = e.n
  AND a.patient_id IN (SELECT patient_id FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%');

-- A few visits were moved: the old row stays as history, without a code, and the new one points to it.
DO $$
DECLARE
    visit appointments;
    old_id integer;
BEGIN
    FOR visit IN
        SELECT a.* FROM appointments a JOIN patients p USING (clinic_id, patient_id)
        WHERE a.clinic_id = 1 AND p.phone LIKE '+35970000%' AND a.status = 'confirmed'
        ORDER BY a.starts_at LIMIT 5
    LOOP
        INSERT INTO appointments (clinic_id, patient_id, practitioner_id, service_id, starts_at, ends_at, status)
        VALUES (1, visit.patient_id, visit.practitioner_id, visit.service_id,
                visit.starts_at - interval '7 days', visit.ends_at - interval '7 days', 'rescheduled')
        RETURNING appointment_id INTO old_id;
        UPDATE appointments SET rescheduled_from_id = old_id
        WHERE clinic_id = 1 AND appointment_id = visit.appointment_id;
    END LOOP;
END $$;

-- One phone call behind most demo bookings, made one to six days before the visit, never in the future.
INSERT INTO calls (clinic_id, conversation_id, caller_phone, caller_patient_id, appointment_id,
                   started_at, ended_at, summary)
SELECT 1, 'demo-' || a.appointment_id, p.phone, p.patient_id, a.appointment_id,
       c.at, c.at + make_interval(secs => 45 + (a.appointment_id * 53) % 240),
       'Пациентът записа час за „' || s.name || '“ при ' || d.full_name || '.'
FROM appointments a
JOIN services s ON s.clinic_id = 1 AND s.service_id = a.service_id
JOIN practitioners d ON d.clinic_id = 1 AND d.practitioner_id = a.practitioner_id
JOIN patients p ON p.clinic_id = 1 AND p.patient_id = a.patient_id AND p.phone LIKE '+35970000%'
CROSS JOIN LATERAL (
  SELECT (a.starts_at::date - (1 + a.appointment_id % 6) + time '07:30'
          + make_interval(mins => (a.appointment_id * 37) % 840))::timestamptz AS at) c
WHERE a.appointment_id % 4 <> 0 AND a.status <> 'rescheduled' AND c.at < now();

-- Calls that ended with a question instead of a booking. Each one left a task for the staff.
WITH questions(n, phone, note, done) AS (VALUES
  (1, '+35970000002', 'Иван Попов пита дали коронка се прави за едно посещение.', false),
  (2, '+35970000011', 'Радостина Илиева иска цена за избелване, преди да запише час.', false),
  (3, '+35970000016', 'Христо Иванов има оток след вадене на зъб. Да му се звънне днес.', false),
  (4, '+35970000020', 'Александър Русев иска фактура за последното почистване.', true),
  (5, '+35970000007', 'Виктория Ангелова пита дали дъщеря ѝ може да дойде в същия час.', true)),
question_calls AS (
  INSERT INTO calls (clinic_id, conversation_id, caller_phone, caller_patient_id, started_at, ended_at, summary)
  SELECT 1, 'demo-question-' || q.n, q.phone, p.patient_id,
         now() - make_interval(hours => q.n * 5), now() - make_interval(hours => q.n * 5) + interval '95 seconds', q.note
  FROM questions q JOIN patients p ON p.clinic_id = 1 AND p.phone = q.phone
  RETURNING call_id, conversation_id, caller_phone, ended_at)
INSERT INTO tasks (clinic_id, kind, callback_phone, call_id, description, created_at, completed_at)
SELECT 1, 'callback', q.phone, c.call_id, q.note, c.ended_at, CASE WHEN q.done THEN now() END
FROM questions q JOIN question_calls c ON c.conversation_id = 'demo-question-' || q.n;

-- The assistant answers from these. Answers the staff already wrote stay as they are.
UPDATE faq_items SET question = 'Какво е работното време?',
       answer = 'От понеделник до петък, от 9:00 до 17:00, с почивка от 12:00 до 13:00.'
WHERE clinic_id = 1 AND question = 'When are you open?'
  AND NOT EXISTS (SELECT 1 FROM faq_items WHERE clinic_id = 1 AND question = 'Какво е работното време?');
INSERT INTO faq_items (clinic_id, question, answer) VALUES
  (1, 'Как да отменя или преместя час?', 'По телефона или в сайта, с кода от 10 цифри и телефона, с който е записан часът.'),
  (1, 'Мога ли да платя с карта?', 'Да, приемаме карти и плащане в брой.'),
  (1, 'Преглеждате ли деца?', 'Да. Детето трябва да дойде с родител или настойник.')
ON CONFLICT DO NOTHING;

-- Demo numbers are not real patients: mark their visits as reminded so no SMS is ever sent to them.
UPDATE appointments SET reminded_at = now()
WHERE clinic_id = 1 AND patient_id IN (SELECT patient_id FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%');

COMMIT;
