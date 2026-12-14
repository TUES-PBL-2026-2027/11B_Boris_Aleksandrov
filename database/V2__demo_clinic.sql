-- The demo clinic every new install starts with. The setup wizard lets staff rename all of it.
INSERT INTO clinics (name) VALUES ('Nine Dental Clinic');
INSERT INTO practitioners (clinic_id, full_name) VALUES (1, 'Dr Ivanova'), (1, 'Dr Petrov');
INSERT INTO services (clinic_id, name, duration_minutes) VALUES (1, 'Check-up', 30), (1, 'Cleaning', 60);
INSERT INTO service_practitioners (clinic_id, practitioner_id, service_id)
SELECT 1, p.practitioner_id, s.service_id FROM practitioners p CROSS JOIN services s;
-- Monday to Friday 9:00-17:00 with a lunch break 12:00-13:00.
INSERT INTO working_hours (clinic_id, practitioner_id, day_of_week, start_time, end_time)
SELECT 1, practitioner_id, day, '09:00', '17:00' FROM practitioners CROSS JOIN generate_series(1, 5) day;
INSERT INTO breaks (clinic_id, practitioner_id, day_of_week, start_time, end_time)
SELECT clinic_id, practitioner_id, day_of_week, '12:00', '13:00' FROM working_hours;
INSERT INTO faq_items (clinic_id, question, answer)
VALUES (1, 'When are you open?', 'Monday to Friday, 9:00 to 17:00, with a lunch break from 12:00 to 13:00.');
