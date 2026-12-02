alter table users drop constraint if exists users_role_check;

update users set role = 'external' where role = 'warehouse';

alter table users
  add constraint users_role_check check (role in ('admin', 'main', 'external', 'viewer'));

alter table users
  add column if not exists active boolean not null default true;

create unique index if not exists users_username_lower_idx on users (lower(username));

insert into users (username, password_hash, role) values
  ('admin', '$2b$10$XRjnacXqA/FoRrZyowEfmOdSybYcwK/hn4xnxSXl1P0dTemfsoyjK', 'admin'),
  ('main', '$2b$10$1eIXLrDUHB9WeFa.vFgMX.EOSnN2o5ZexVwowuPlS2CAIBkpaz032', 'main')
on conflict (username) do nothing;

create table delivery_requests (
  id bigserial primary key,
  dr_number text not null unique,
  direction text not null check (direction in ('in', 'out')),
  status text not null check (status in ('pending', 'discrepancy', 'completed')),
  truck_plate text not null,
  transport_note text not null default '',
  requester_id integer not null references users (id),
  created_at timestamptz not null default now(),
  occurred_at timestamptz,
  actual_truck_plate text,
  signatory text,
  operator_id integer references users (id),
  completed_at timestamptz,
  discrepancy_note text,
  resolution_note text
);

create index delivery_requests_status_idx on delivery_requests (status, created_at desc);

create table delivery_request_lines (
  id bigserial primary key,
  request_id bigint not null references delivery_requests (id),
  mold_number text not null,
  quantity integer not null default 1 check (quantity = 1),
  unique (request_id, mold_number)
);

create index delivery_request_lines_mold_idx on delivery_request_lines (upper(mold_number));

create table delivery_request_events (
  id bigserial primary key,
  request_id bigint not null references delivery_requests (id),
  actor_id integer not null references users (id),
  event_type text not null check (event_type in ('created', 'printed', 'discrepancy', 'resolved', 'completed')),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index delivery_request_events_request_idx
  on delivery_request_events (request_id, created_at);

alter table movements
  add column request_id bigint references delivery_requests (id);

create index movements_request_id_idx on movements (request_id);
