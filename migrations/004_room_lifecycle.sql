alter table room_history drop constraint if exists room_history_code_fkey;
alter table room_history
  add constraint room_history_code_fkey
  foreign key (code) references rooms(code) on delete cascade;

alter table room_seats drop constraint if exists room_seats_code_fkey;
alter table room_seats
  add constraint room_seats_code_fkey
  foreign key (code) references rooms(code) on delete cascade;

create index if not exists rooms_updated_at on rooms (updated_at);

create table if not exists catalog_store (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
