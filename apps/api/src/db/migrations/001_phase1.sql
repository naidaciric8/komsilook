
--creates nine tables for phase 1, establishes relationships, adds geo indexing and inserts initial data
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    is_anonymous BOOLEAN DEFAULT TRUE,
    display_name TEXT,
    email TEXT,
    password_hash TEXT,
    role TEXT DEFAULT 'CITIZEN',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Municipalities
CREATE TABLE IF NOT EXISTS municipalities (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

-- 3. Institutions
CREATE TABLE IF NOT EXISTS institutions (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    email TEXT,
    type TEXT
);

-- 4. Categories
CREATE TABLE IF NOT EXISTS categories (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    default_institution_id BIGINT REFERENCES institutions(id)
);

-- 5. Reports
CREATE TABLE IF NOT EXISTS reports (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    title VARCHAR(120) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    category_id BIGINT REFERENCES categories(id),
    municipality_id BIGINT REFERENCES municipalities(id),
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    location GEOGRAPHY(POINT, 4326)
      GENERATED ALWAYS AS (
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
      ) STORED,
    status TEXT DEFAULT 'OTVOREN',
    support_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Report photos
CREATE TABLE IF NOT EXISTS report_photos (
    id BIGSERIAL PRIMARY KEY,
    report_id BIGINT REFERENCES reports(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    cloudinary_id TEXT
);

-- 7. Report supports
CREATE TABLE IF NOT EXISTS report_supports (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    report_id BIGINT REFERENCES reports(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, report_id)
);

-- 8. Petitions
CREATE TABLE IF NOT EXISTS petitions (
    id BIGSERIAL PRIMARY KEY,
    report_id BIGINT UNIQUE REFERENCES reports(id),
    institution_id BIGINT REFERENCES institutions(id),
    title TEXT NOT NULL,
    body TEXT DEFAULT '',
    goal INTEGER DEFAULT 50,
    signature_count INTEGER DEFAULT 0,
    status TEXT DEFAULT 'AKTIVNA',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Petition signatures
CREATE TABLE IF NOT EXISTS petition_signatures (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    petition_id BIGINT REFERENCES petitions(id) ON DELETE CASCADE,
    full_name VARCHAR(100) NOT NULL,
    email TEXT NOT NULL,
    municipality_id BIGINT REFERENCES municipalities(id),
    comment TEXT,
    email_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS unique_petition_email
ON petition_signatures (petition_id, LOWER(email));

CREATE INDEX IF NOT EXISTS reports_location_idx
ON reports USING GIST(location);

CREATE INDEX IF NOT EXISTS reports_status_idx
ON reports(status);

CREATE INDEX IF NOT EXISTS reports_category_idx
ON reports(category_id);

-- Seed municipalities
INSERT INTO municipalities (name) VALUES
('Centar'),
('Novi Grad'),
('Novo Sarajevo'),
('Stari Grad'),
('Ilidža'),
('Vogošća'),
('Hadžići'),
('Ilijaš'),
('Trnovo')
ON CONFLICT DO NOTHING;

-- Seed institutions
INSERT INTO institutions (name, type) VALUES
('Općina Centar', 'OPCINA'),
('Općina Novi Grad', 'OPCINA'),
('Općina Novo Sarajevo', 'OPCINA'),
('Općina Stari Grad', 'OPCINA'),
('KJKP Rad', 'KJKP'),
('KJKP Vodovod i kanalizacija', 'KJKP'),
('KJKP Park', 'KJKP'),
('Kanton Sarajevo', 'KANTON'),
('Grad Sarajevo', 'GRAD')
ON CONFLICT DO NOTHING;

-- Seed categories
INSERT INTO categories (name) VALUES
('Ceste'),
('Rasvjeta'),
('Otpad'),
('Voda'),
('Zelenilo'),
('Saobraćaj'),
('Ostalo')
ON CONFLICT DO NOTHING;
