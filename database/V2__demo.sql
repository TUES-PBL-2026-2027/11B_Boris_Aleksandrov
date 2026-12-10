INSERT INTO clinics VALUES (1, 'Дентална клиника Девет', false);
INSERT INTO practitioners (clinic_id, name) VALUES (1, 'Д-р Иванова'), (1, 'Д-р Петров');
INSERT INTO services (clinic_id, name, minutes) VALUES (1, 'Профилактичен преглед', 30), (1, 'Почистване', 60);
INSERT INTO service_practitioners SELECT 1, p.id, s.id FROM practitioners p CROSS JOIN services s;
INSERT INTO working_hours (clinic_id, practitioner_id, weekday, opens, closes)
SELECT 1, p.id, day, opens, closes FROM practitioners p CROSS JOIN generate_series(1,5) day
CROSS JOIN (VALUES (time '09:00',time '12:00'),(time '13:00',time '17:00')) hours(opens,closes);
INSERT INTO faq_items (clinic_id, question, answer) VALUES (1,'Кога работите?', 'От понеделник до петък, 9–12 и 13–17 часа.');
