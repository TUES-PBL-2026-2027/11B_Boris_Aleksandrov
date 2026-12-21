-- The app is in Bulgarian, so the demo clinic's English defaults from V2 get Bulgarian names.
-- Only rows still holding the original value change; names staff already edited stay as they are.
UPDATE clinics SET name = 'Девет Дентал' WHERE name = 'Nine Dental Clinic';
UPDATE practitioners SET full_name = 'д-р Иванова' WHERE full_name = 'Dr Ivanova';
UPDATE practitioners SET full_name = 'д-р Петров' WHERE full_name = 'Dr Petrov';
UPDATE services SET name = 'Преглед' WHERE name = 'Check-up';
UPDATE services SET name = 'Почистване' WHERE name = 'Cleaning';
UPDATE services SET name = 'Избелване' WHERE name = 'Whitening';
