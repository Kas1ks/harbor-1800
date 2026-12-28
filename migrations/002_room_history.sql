create table if not exists room_history (
  code text not null references rooms(code),
  seq integer not null,
  state jsonb not null,
  primary key (code, seq)
);
