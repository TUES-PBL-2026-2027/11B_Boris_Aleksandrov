# CallNine – релационна диаграма

За всеки час са нужни пациент и допустима двойка лекар–услуга. Разговор може да има и без разпознат пациент, например при въпрос за работното време.

```mermaid
erDiagram
    clinics {
        integer clinic_id PK
        text name
        boolean requires_confirmation
        boolean onboarded
    }
    employees {
        integer clinic_id PK, FK, UK
        integer employee_id PK
        text full_name
        text email UK
        text password_hash
        text role
        boolean is_active
    }
    patients {
        integer clinic_id PK, FK
        integer patient_id PK
        text full_name
        text phone
    }
    practitioners {
        integer clinic_id PK, FK
        integer practitioner_id PK
        text full_name
    }
    services {
        integer clinic_id PK, FK, UK
        integer service_id PK
        text name UK
        smallint duration_minutes
    }
    service_practitioners {
        integer clinic_id PK, FK
        integer practitioner_id PK, FK
        integer service_id PK, FK
    }
    working_hours {
        integer clinic_id PK, FK
        integer practitioner_id PK, FK
        smallint day_of_week PK
        time start_time
        time end_time
    }
    breaks {
        integer clinic_id PK, FK
        integer practitioner_id PK, FK
        smallint day_of_week PK, FK
        time start_time PK
        time end_time
    }
    appointments {
        integer clinic_id PK, FK, UK
        integer appointment_id PK
        integer patient_id FK
        integer practitioner_id FK
        integer service_id FK
        timestamptz starts_at
        timestamptz ends_at
        text status
        integer confirmed_by FK
        integer rescheduled_from_id FK, UK
        text reference UK
        timestamptz reminded_at
    }
    calls {
        integer clinic_id PK, FK
        integer call_id PK
        text caller_phone
        integer caller_patient_id FK
        integer appointment_id FK
        timestamptz started_at
        timestamptz ended_at
        text summary
        text conversation_id UK
    }
    tasks {
        integer clinic_id PK, FK
        integer task_id PK
        text kind
        text description
        text callback_phone
        integer call_id FK
        integer patient_id FK
        integer appointment_id FK
        integer assigned_to FK
        timestamptz created_at
        timestamptz completed_at
    }
    faq_items {
        integer clinic_id PK, FK, UK
        integer faq_id PK
        text question UK
        text answer
    }

    clinics ||--o{ employees : "има профили"
    clinics ||--o{ patients : "регистрира"
    clinics ||--o{ practitioners : "има лекари"
    clinics ||--o{ services : "предлага"
    clinics ||--o{ faq_items : "публикува"
    clinics ||--o{ calls : "приема"
    clinics ||--o{ tasks : "възлага"
    practitioners ||--o{ working_hours : "работи по график"
    working_hours ||--o{ breaks : "включва"
    practitioners ||--o{ service_practitioners : "извършва"
    services ||--o{ service_practitioners : "се извършва от"
    service_practitioners ||..o{ appointments : "определя лекар и услуга"
    patients ||..o{ appointments : "записва"
    employees |o..o{ appointments : "потвърждава"
    appointments |o..o| appointments : "се премества в"
    patients |o..o{ calls : "се обажда"
    appointments |o..o{ calls : "е тема на"
    calls |o..o{ tasks : "поражда"
    patients |o..o{ tasks : "е свързан с"
    appointments |o..o{ tasks : "е повод за"
    employees |o..o{ tasks : "изпълнява"
```

**Ключове.** `PK` е първичен ключ, `FK` е външен ключ, а `UK` е уникален ключ. Всички колони с `PK` в една таблица образуват един ключ. Същото важи за `UK`. Например имейлът е уникален в рамките на клиниката. Всеки външен ключ включва `clinic_id`. Връзката към `service_practitioners` включва още `practitioner_id` и `service_id`.

**Връзки.** `||` означава точно един запис, `|o` или `o|` – нула или един, а `o{` – нула или повече. При плътна линия целият външен ключ е част от първичния ключ на зависимата таблица. При прекъсната линия това условие не е изпълнено.

[Описание и правила](README.md) · [SQL схема](V1__schema.sql)
