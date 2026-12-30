create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 20),
  provider text not null default 'unknown' check (char_length(provider) <= 20),
  created_at timestamptz not null default now()
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 40),
  party_size smallint not null default 1 check (party_size between 1 and 20),
  home_out char(3) not null check (home_out ~ '^[A-Z]{3}$'),
  airport_in char(3) not null check (airport_in ~ '^[A-Z]{3}$'),
  airport_out char(3) not null check (airport_out ~ '^[A-Z]{3}$'),
  home_back char(3) not null check (home_back ~ '^[A-Z]{3}$'),
  out_departs_at timestamp not null,
  out_arrives_at timestamp not null,
  back_departs_at timestamp not null,
  back_arrives_at timestamp not null,
  out_flight_no text check (char_length(out_flight_no) <= 10),
  back_flight_no text check (char_length(back_flight_no) <= 10),
  arrival_buffer_min smallint not null default 60 check (arrival_buffer_min between 0 and 360),
  departure_buffer_min smallint not null default 120 check (departure_buffer_min between 0 and 360),
  nights_override smallint check (nights_override between 0 and 90),
  days_override smallint check (days_override between 1 and 91),
  inflight_nights date[] not null default '{}' check (cardinality(inflight_nights) <= 5),
  money_display text not null default 'both' check (money_display in ('both', 'local', 'krw')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_range check (
    back_arrives_at::date >= out_departs_at::date
    and back_arrives_at::date - out_departs_at::date <= 60
    and back_departs_at > out_arrives_at
  )
);
create index trips_owner_idx on public.trips (owner_id);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 20),
  provider text not null default 'unknown',
  color smallint not null default 0 check (color between 0 and 19),
  role text not null default 'editor' check (role in ('owner', 'editor')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'left')),
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  unique (trip_id, user_id),
  unique (id, trip_id)
);
create unique index trip_members_owner_idx on public.trip_members (trip_id) where role = 'owner';
create index trip_members_user_idx on public.trip_members (user_id);

create table public.share_links (
  trip_id uuid primary key references public.trips (id) on delete cascade,
  token text not null unique check (char_length(token) = 32),
  created_at timestamptz not null default now()
);

create table public.lodgings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  address text check (char_length(address) <= 200),
  place_id text check (char_length(place_id) <= 300),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  coords_at timestamptz,
  check_in date not null,
  check_out date not null,
  created_at timestamptz not null default now(),
  check (check_out > check_in),
  check ((lat is null) = (lng is null))
);
create index lodgings_trip_idx on public.lodgings (trip_id, check_in);

create table public.day_settings (
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_index smallint not null check (day_index between 1 and 61),
  start_min smallint not null check (start_min between 0 and 1439),
  primary key (trip_id, day_index)
);

create table public.stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_index smallint not null check (day_index between 1 and 61),
  position integer not null check (position >= 0),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  address text check (char_length(address) <= 200),
  memo text check (char_length(memo) <= 500),
  category text not null default 'etc' check (category in ('food', 'cafe', 'sight', 'museum', 'shopping', 'etc')),
  stay_min smallint not null default 60 check (stay_min between 10 and 900),
  place_id text check (char_length(place_id) <= 300),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  coords_at timestamptz,
  hours jsonb check (pg_column_size(hours) <= 8192),
  hours_at timestamptz,
  created_at timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);
create index stops_trip_idx on public.stops (trip_id, day_index, position);

create table public.legs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_index smallint not null check (day_index between 1 and 61),
  from_ref text not null check (from_ref ~ '^(airport_in|airport_out|(lodging|stop):[0-9a-f-]{36})$'),
  to_ref text not null check (to_ref ~ '^(airport_in|airport_out|(lodging|stop):[0-9a-f-]{36})$'),
  mode text not null check (mode in ('car', 'walk', 'transit', 'taxi')),
  duration_min integer not null check (duration_min between 0 and 2880),
  distance_m integer check (distance_m between 0 and 5000000),
  fare_amount numeric(14, 2) check (fare_amount between 0 and 1000000000),
  fare_currency char(3) check (fare_currency ~ '^[A-Z]{3}$'),
  fare_source text not null default 'none' check (fare_source in ('google', 'estimate', 'manual', 'free', 'none')),
  source text not null check (source in ('google', 'manual')),
  transfers smallint check (transfers between 0 and 20),
  steps jsonb check (pg_column_size(steps) <= 32768),
  path text check (char_length(path) <= 60000),
  path_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (trip_id, day_index, from_ref, to_ref),
  check ((fare_amount is null) = (fare_currency is null))
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  category text not null check (category in ('flight', 'lodging', 'food', 'transport', 'etc')),
  amount numeric(14, 2) not null check (amount > 0 and amount <= 1000000000),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  day_index smallint check (day_index between 1 and 61),
  spent_on date not null,
  payer_id uuid,
  fx_rate numeric(18, 8) not null check (fx_rate > 0),
  fx_date date,
  fx_manual boolean not null default false,
  krw_amount bigint not null check (krw_amount between 0 and 100000000000),
  leg_id uuid references public.legs (id) on delete set null,
  leg_state text not null default 'none' check (leg_state in ('none', 'auto', 'edited')),
  original_amount numeric(14, 2),
  estimated boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, trip_id),
  foreign key (payer_id, trip_id) references public.trip_members (id, trip_id)
);
create unique index expenses_leg_idx on public.expenses (leg_id) where leg_id is not null;
create index expenses_trip_idx on public.expenses (trip_id, spent_on);

create table public.expense_shares (
  expense_id uuid not null,
  trip_id uuid not null,
  member_id uuid not null,
  primary key (expense_id, member_id),
  foreign key (expense_id, trip_id) references public.expenses (id, trip_id) on delete cascade,
  foreign key (member_id, trip_id) references public.trip_members (id, trip_id)
);
create index expense_shares_trip_idx on public.expense_shares (trip_id);
create index expense_shares_member_idx on public.expense_shares (member_id);

create table public.pack_categories (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  owner_member_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 20),
  created_at timestamptz not null default now(),
  unique (id, trip_id),
  foreign key (owner_member_id, trip_id) references public.trip_members (id, trip_id) on delete cascade
);
create index pack_categories_trip_idx on public.pack_categories (trip_id);

create table public.pack_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  scope text not null check (scope in ('personal', 'shared')),
  category text not null check (category in ('essential', 'clothes', 'medicine', 'toiletry', 'electronics', 'shared', 'custom')),
  custom_category_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  owner_member_id uuid not null,
  assignee_id uuid,
  checked boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (owner_member_id, trip_id) references public.trip_members (id, trip_id) on delete cascade,
  foreign key (assignee_id, trip_id) references public.trip_members (id, trip_id),
  foreign key (custom_category_id, trip_id) references public.pack_categories (id, trip_id) on delete cascade,
  check ((category = 'custom') = (custom_category_id is not null)),
  check ((scope = 'shared') = (category = 'shared')),
  check (scope = 'shared' or assignee_id is null)
);
create index pack_items_trip_idx on public.pack_items (trip_id);

create table public.google_cache (
  key text primary key check (char_length(key) <= 600),
  body jsonb not null,
  expires_at timestamptz not null
);
create index google_cache_expires_idx on public.google_cache (expires_at);

create table public.api_usage (
  bucket text primary key check (char_length(bucket) <= 200),
  used integer not null default 0,
  updated_at timestamptz not null default now()
);

create table public.fx_rates (
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  rate_date date not null,
  krw_rate numeric(18, 8) not null check (krw_rate > 0),
  primary key (currency, rate_date)
);
