create table if not exists rooms (
  code text primary key,
  version integer not null default 1,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists room_seats (
  code text not null references rooms(code),
  viewer_sub text not null,
  seat_key text not null,
  seat integer not null,
  display_name text not null,
  primary key (code, seat_key)
);

create index if not exists room_seats_viewer on room_seats (code, viewer_sub);
