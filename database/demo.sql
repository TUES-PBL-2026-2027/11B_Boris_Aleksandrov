-- Demo data for presentations: a busy clinic with 4 doctors, 8 services, 150 patients, two months of
-- history, a filled month ahead, calls, tasks and FAQ.
-- Every person here is invented.
-- Not a Flyway migration (only V*.sql are), so tests start from an empty schedule.
-- psql logs in as the database owner, a superuser, so row-level security does not hide rows here.
-- Run with ./scripts/demo-data.sh. Safe to run again: it removes and rebuilds only its own rows,
-- which are marked by the +35970000 phone prefix, the demo- conversation id and @demo.callnine.local.
-- The extra doctors, services and FAQ are added once and then stay, like real settings.
BEGIN;
-- The clinic works in Sofia time; plain dates and times below are read in it.
SET LOCAL TIME ZONE 'Europe/Sofia';

DELETE FROM tasks WHERE clinic_id = 1
  AND (callback_phone LIKE '+35970000%'
       OR assigned_to IN (SELECT employee_id FROM employees WHERE clinic_id = 1 AND email LIKE '%@demo.callnine.local'));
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

-- What the clinic offers. A service with the same name is already there, so it is skipped.
INSERT INTO services (clinic_id, name, duration_minutes) VALUES
  (1, 'Преглед', 30), (1, 'Почистване', 60), (1, 'Избелване', 60), (1, 'Пломба', 45),
  (1, 'Лечение на канал', 90), (1, 'Коронка', 60), (1, 'Вадене на зъб', 30), (1, 'Детски преглед', 30)
ON CONFLICT DO NOTHING;

-- Two more doctors: one for children, one surgeon.
INSERT INTO practitioners (clinic_id, full_name)
SELECT 1, name FROM (VALUES ('д-р Стоянова'), ('д-р Николов')) AS t(name)
WHERE NOT EXISTS (SELECT 1 FROM practitioners p WHERE p.clinic_id = 1 AND p.full_name = t.name);

-- Who does what.
INSERT INTO service_practitioners (clinic_id, practitioner_id, service_id)
SELECT 1, p.practitioner_id, s.service_id
FROM (VALUES
  ('д-р Иванова', ARRAY['Преглед', 'Почистване', 'Избелване', 'Пломба']),
  ('д-р Петров', ARRAY['Преглед', 'Почистване', 'Пломба', 'Лечение на канал']),
  ('д-р Стоянова', ARRAY['Детски преглед', 'Преглед', 'Почистване', 'Пломба']),
  ('д-р Николов', ARRAY['Преглед', 'Вадене на зъб', 'Коронка', 'Лечение на канал'])) AS t(doctor, offers)
JOIN practitioners p ON p.clinic_id = 1 AND p.full_name = t.doctor
JOIN services s ON s.clinic_id = 1 AND s.name = ANY (t.offers)
ON CONFLICT DO NOTHING;

-- The new doctors work 9:00-17:00 with a lunch break; the surgeon comes on Monday, Wednesday and Friday.
WITH new_hours AS (
  INSERT INTO working_hours (clinic_id, practitioner_id, day_of_week, start_time, end_time)
  SELECT 1, p.practitioner_id, day, '09:00', '17:00'
  FROM practitioners p CROSS JOIN generate_series(1, 5) day
  WHERE p.clinic_id = 1
    AND (p.full_name = 'д-р Стоянова' OR (p.full_name = 'д-р Николов' AND day IN (1, 3, 5)))
    AND NOT EXISTS (SELECT 1 FROM working_hours w WHERE w.clinic_id = 1 AND w.practitioner_id = p.practitioner_id)
  RETURNING practitioner_id, day_of_week)
INSERT INTO breaks (clinic_id, practitioner_id, day_of_week, start_time, end_time)
SELECT 1, practitioner_id, day_of_week, '12:00', '13:00' FROM new_hours;

-- 150 patients: 75 women and 75 men. Each first name meets five different family names, so no two
-- people have the same name.
WITH names(first, last, block) AS (VALUES
  (ARRAY['Мария', 'Елена', 'София', 'Виктория', 'Даниела', 'Радостина', 'Теодора', 'Яна', 'Мила', 'Десислава',
         'Надежда', 'Гергана', 'Ивана', 'Калина', 'Биляна'],
   ARRAY['Георгиева', 'Николова', 'Костова', 'Ангелова', 'Христова', 'Илиева', 'Маринова', 'Атанасова', 'Павлова', 'Добрева'], 0),
  (ARRAY['Иван', 'Георги', 'Николай', 'Петър', 'Калин', 'Мартин', 'Стефан', 'Христо', 'Борис', 'Александър',
         'Симеон', 'Виктор', 'Димитър', 'Тодор', 'Огнян'],
   ARRAY['Попов', 'Димитров', 'Тодоров', 'Стоянов', 'Василев', 'Колев', 'Петков', 'Иванов', 'Русев', 'Ненов'], 1))
INSERT INTO patients (clinic_id, full_name, phone)
SELECT 1, first[1 + i % 15] || ' ' || last[1 + (i + i / 15) % 10], '+35970000' || lpad((block * 75 + i + 1)::text, 3, '0')
FROM names CROSS JOIN generate_series(0, 74) i
ORDER BY i, block;

-- Candidate visits from eight weeks ago to four weeks ahead. Each doctor's day is cut into boxes that
-- never overlap. In every box we put one service that fits and that this doctor offers. A fixed pattern
-- leaves about a quarter of the boxes empty, so the calendar still shows open times.
WITH boxes(t, room) AS (VALUES
  (time '09:00', 90), (time '10:30', 30), (time '11:00', 60),
  (time '13:00', 60), (time '14:00', 90), (time '15:30', 30), (time '16:00', 60)),
days AS (
  SELECT d::date AS day
  FROM generate_series(date_trunc('week', current_date) - interval '56 days',
                       date_trunc('week', current_date) + interval '27 days', interval '1 day') d),
people AS (
  SELECT array_agg(patient_id ORDER BY patient_id) AS ids FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%'),
candidates AS (
  SELECT p.practitioner_id, s.service_id,
         day + sl.t AS starts, day + sl.t + make_interval(mins => s.duration_minutes) AS ends,
         row_number() OVER (ORDER BY day, p.practitioner_id, sl.t) AS n
  FROM days
  CROSS JOIN boxes sl
  JOIN practitioners p ON p.clinic_id = 1
  -- hashtext is the dice: it mixes the services, but the same day always gives the same result.
  CROSS JOIN LATERAL (
    SELECT s.service_id, s.duration_minutes
    FROM services s JOIN service_practitioners sp USING (clinic_id, service_id)
    WHERE s.clinic_id = 1 AND sp.practitioner_id = p.practitioner_id AND s.duration_minutes <= sl.room
    ORDER BY hashtext(concat(day, p.practitioner_id, sl.t, s.service_id)) LIMIT 1) s
  -- Closed on Christmas and New Year.
  WHERE to_char(day, 'MM-DD') NOT IN ('12-24', '12-25', '12-26', '01-01')
    AND (extract(doy FROM day)::int + p.practitioner_id * 3 + extract(hour FROM sl.t)::int) % 4 <> 0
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
         WHEN n % 12 = 0 THEN 'pending'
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
        ORDER BY a.starts_at LIMIT 15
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
-- {name} becomes the name of the patient with that phone.
WITH questions(n, phone, note, done) AS (VALUES
  (1, '+35970000002', '{name} пита дали коронка се прави за едно посещение.', false),
  (2, '+35970000011', '{name} иска цена за избелване, преди да запише час.', false),
  (3, '+35970000016', '{name} има оток след вадене на зъб. Да се звънне днес.', false),
  (4, '+35970000031', '{name} пита може ли рентгенова снимка от друга клиника.', false),
  (5, '+35970000048', '{name} търси час след 17:00.', false),
  (6, '+35970000020', '{name} иска фактура за последното почистване.', true),
  (7, '+35970000007', '{name} пита дали детето може да дойде в същия час.', true),
  (8, '+35970000063', '{name} пита има ли паркинг до клиниката.', true),
  (9, '+35970000085', '{name} иска да смени телефона в картона си.', true),
  (10, '+35970000102', '{name} пита колко време не се яде след пломба.', true)),
question_calls AS (
  INSERT INTO calls (clinic_id, conversation_id, caller_phone, caller_patient_id, started_at, ended_at, summary)
  SELECT 1, 'demo-question-' || q.n, q.phone, p.patient_id,
         now() - make_interval(hours => q.n * 5), now() - make_interval(hours => q.n * 5) + interval '95 seconds',
         replace(q.note, '{name}', p.full_name)
  FROM questions q JOIN patients p ON p.clinic_id = 1 AND p.phone = q.phone
  RETURNING call_id, conversation_id, summary, ended_at)
INSERT INTO tasks (clinic_id, kind, callback_phone, call_id, description, created_at, completed_at)
SELECT 1, 'callback', q.phone, c.call_id, c.summary, c.ended_at, CASE WHEN q.done THEN now() END
FROM questions q JOIN question_calls c ON c.conversation_id = 'demo-question-' || q.n;

-- Jobs inside the clinic, given to one of the receptionists.
INSERT INTO tasks (clinic_id, kind, description, assigned_to, created_at, completed_at)
SELECT 1, 'administrative', t.note, e.employee_id, now() - t.age, CASE WHEN t.done THEN now() - t.age / 2 END
FROM (VALUES
  ('Да се поръчат ръкавици и маски.', 'silvia', interval '1 day', false),
  ('Да се потвърди часът на техника за рентгена.', 'dimitar', interval '2 days', false),
  ('Да се обнови графикът за празниците.', 'silvia', interval '4 days', true),
  ('Да се изпратят документите на счетоводителя.', 'dimitar', interval '6 days', true)) AS t(note, who, age, done)
JOIN employees e ON e.clinic_id = 1 AND e.email = t.who || '@demo.callnine.local';

-- The assistant answers from these. Answers the staff already wrote stay as they are.
UPDATE faq_items SET question = 'Какво е работното време?',
       answer = 'От понеделник до петък, от 9:00 до 17:00, с почивка от 12:00 до 13:00.'
WHERE clinic_id = 1 AND question = 'When are you open?'
  AND NOT EXISTS (SELECT 1 FROM faq_items WHERE clinic_id = 1 AND question = 'Какво е работното време?');
INSERT INTO faq_items (clinic_id, question, answer) VALUES
  (1, 'Как да отменя или преместя час?', 'По телефона или в сайта, с кода от 10 цифри и телефона, с който е записан часът.'),
  (1, 'Мога ли да платя с карта?', 'Да, приемаме карти и плащане в брой.'),
  (1, 'Преглеждате ли деца?', 'Да. Детето трябва да дойде с родител или настойник.'),
  (1, 'Боли ли почистването?', 'Не. При чувствителни зъби лекарят може да сложи упойка.'),
  (1, 'Какво да нося за първия преглед?', 'Лична карта и снимки на зъбите, ако имате от последната година.'),
  (1, 'Колко време отнема лечението на канал?', 'Около час и половина. Понякога е нужно второ посещение.'),
  (1, 'Какво да правя при силна болка?', 'Обадете се веднага. Ще потърсим най-близкия свободен час. При оток, който пречи на дишането, звънете на 112.'),
  (1, 'Колко по-рано да дойда?', 'Десет минути преди часа са достатъчни.')
ON CONFLICT DO NOTHING;

-- Demo numbers are not real patients: mark their visits as reminded so no SMS is ever sent to them.
UPDATE appointments SET reminded_at = now()
WHERE clinic_id = 1 AND patient_id IN (SELECT patient_id FROM patients WHERE clinic_id = 1 AND phone LIKE '+35970000%');

COMMIT;
