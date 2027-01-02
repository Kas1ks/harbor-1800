create table if not exists room_spectators (
  code text not null references rooms(code) on delete cascade,
  seat_key text not null,
  spectator_id integer not null,
  display_name text not null,
  primary key (code, seat_key)
);
