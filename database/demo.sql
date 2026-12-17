BEGIN;
INSERT INTO clinics(name) VALUES ('Дентален център Пример') RETURNING clinic_id \gset
INSERT INTO employees(clinic_id,full_name,email,password_hash,role)
VALUES (:clinic_id,'Демо администратор','admin@example.test',crypt(:'password',gen_salt('bf',10)),'admin');
INSERT INTO practitioners(clinic_id,full_name) VALUES (:clinic_id,'Д-р Примерова') RETURNING practitioner_id \gset
INSERT INTO services(clinic_id,name,duration_minutes) VALUES (:clinic_id,'Преглед',30) RETURNING service_id \gset
INSERT INTO service_practitioners VALUES (:clinic_id,:practitioner_id,:service_id);
INSERT INTO working_hours SELECT :clinic_id,:practitioner_id,d,'09:00','18:00' FROM generate_series(1,5) d;
INSERT INTO breaks SELECT :clinic_id,:practitioner_id,d,'13:00','14:00' FROM generate_series(1,5) d;
INSERT INTO faq_items(clinic_id,question,answer) VALUES (:clinic_id,'Къде се намирате?','На ул. Примерна 1, София.');
COMMIT;
