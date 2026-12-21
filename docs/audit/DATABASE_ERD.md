# Database ERD

התרשים משקף את `backend/src/db/schema/index.ts` בלבד. אין ישויות שלא מופיעות שם.

```mermaid
erDiagram
  users ||--o{ subscriptions : has
  users ||--o{ projects : owns
  users ||--o{ corrections : writes
  projects ||--o{ files : stores
  projects ||--o{ jobs : runs
  projects ||--o{ plans : contains
  projects ||--o{ calculations : computes
  projects ||--o{ boq_items : summarizes
  files ||--o{ plans : sources
  files ||--o{ jobs : optional
  plans ||--o{ rooms : detects
  plans ||--o{ elements : detects
  rooms ||--o{ elements : may_group
  rooms ||--o{ calculations : breaks_down
  elements ||--o{ corrections : revises
  users ||--o{ elements : corrects

  users {
    uuid id PK
    varchar email UK
    text password_hash
    varchar role
    varchar stripe_customer_id
  }
  projects {
    uuid id PK
    uuid user_id FK
    varchar title
    text address
    varchar engineering_code
    timestamp deleted_at
  }
  files {
    uuid id PK
    uuid project_id FK
    varchar file_type
    text path
    int size
  }
  plans {
    uuid id PK
    uuid project_id FK
    uuid file_id FK
    int floors_count
    varchar scale
    jsonb raw_meta
  }
  rooms {
    uuid id PK
    uuid plan_id FK
    int floor_no
    varchar name
    numeric area_m2
    jsonb bbox
    jsonb dimensions
  }
  elements {
    uuid id PK
    uuid plan_id FK
    uuid room_id FK
    varchar type
    real confidence_score
    varchar status
  }
  calculations {
    uuid id PK
    uuid project_id FK
    uuid room_id FK
    varchar item_key
    numeric quantity
    numeric unit_price
  }
  boq_items {
    uuid id PK
    uuid project_id FK
    int item_no
    text description_he
    numeric quantity
    numeric unit_price
  }
  corrections {
    uuid id PK
    uuid element_id FK
    uuid user_id FK
    varchar action
    jsonb corrected_dimensions
  }
  jobs {
    uuid id PK
    uuid project_id FK
    uuid file_id FK
    varchar type
    varchar status
    int progress
  }
  engineering_rules {
    uuid id PK
    varchar code UK
    jsonb json_config
  }
  subscriptions {
    uuid id PK
    uuid user_id FK
    varchar tier
    varchar status
  }
  revoked_tokens {
    varchar jti PK
    timestamp expires_at
  }
```
