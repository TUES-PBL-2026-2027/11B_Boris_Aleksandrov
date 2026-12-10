-- Demo data in English. Only rows still holding the original demo text change.
UPDATE clinics SET name = 'Nine Dental Clinic' WHERE name = 'Дентална клиника Девет';
UPDATE practitioners SET name = 'Dr Ivanova' WHERE name = 'Д-р Иванова';
UPDATE practitioners SET name = 'Dr Petrov' WHERE name = 'Д-р Петров';
UPDATE services SET name = 'Check-up' WHERE name = 'Профилактичен преглед';
UPDATE services SET name = 'Cleaning' WHERE name = 'Почистване';
UPDATE faq_items SET question = 'When are you open?', answer = 'Monday to Friday, 9–12 and 13–17.'
WHERE question = 'Кога работите?';
