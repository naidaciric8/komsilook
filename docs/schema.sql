--Šema baze za Komsilook (Neon).
--Pokreni jednom na praznoj bazi (Neon SQL Editor, Run).

create table categories (
  id serial primary key,
  name text not null
);

create table municipalities (
  id serial primary key,
  name text not null
);

create table reports (
  id serial primary key,
  title text not null,
  description text not null,
  category_id int not null references categories(id),
  municipality_id int not null references municipalities(id),
  lat double precision not null,
  lng double precision not null,
  status text not null default 'OTVOREN',
  created_at timestamptz not null default now()
);

create table report_photos (
  id serial primary key,
  report_id int not null references reports(id) on delete cascade,
  url text not null
);

create table supports (
  id serial primary key,
  report_id int not null references reports(id) on delete cascade,
  session_id text not null,
  created_at timestamptz not null default now(),
  unique (report_id, session_id)
);

-- Početni podaci (šifarnici)
insert into categories (name) values
  ('Rupa na cesti'), ('Pokvarena rasvjeta'), ('Divlja deponija');

insert into municipalities (name) values
  ('Centar'), ('Novo Sarajevo'), ('Novi Grad'), ('Stari Grad'), ('Ilidža'),
  ('Hadžići'), ('Vogošća'), ('Ilijaš'), ('Trnovo');