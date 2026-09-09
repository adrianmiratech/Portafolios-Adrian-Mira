-- Ejecutar en el SQL Editor de Supabase para crear la tabla de estadísticas.

create table if not exists pageviews (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  path text not null,
  referrer text,
  visitor_hash text not null,
  device text,
  browser text
);

create index if not exists pageviews_created_at_idx on pageviews (created_at);
create index if not exists pageviews_path_idx on pageviews (path);

-- Row Level Security: la tabla solo se lee/escribe desde las funciones
-- serverless con la Service Role Key, así que se bloquea el acceso público.
alter table pageviews enable row level security;
