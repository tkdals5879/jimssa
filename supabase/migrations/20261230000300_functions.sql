create function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_name text;
begin
  v_name := btrim(regexp_replace(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'user_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'preferred_username'), ''),
    '여행자'
  ), '[[:cntrl:]]', '', 'g'));
  insert into public.profiles (id, display_name, provider)
  values (
    new.id,
    coalesce(nullif(left(v_name, 20), ''), '여행자'),
    left(coalesce(new.raw_app_meta_data ->> 'provider', 'unknown'), 20)
  );
  return new;
end
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.touch_trip()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;
create trigger trips_touch before update on public.trips
  for each row execute function private.touch_trip();

create function private.new_token()
returns text
language sql volatile set search_path = ''
as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(24), 'base64'), '='), '+/', '-_')
$$;

create function private.trip_days(p_trip uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select (t.back_arrives_at::date - t.out_departs_at::date) + 1 from public.trips t where t.id = p_trip
$$;

create function private.clean_text(p_value text, p_max integer)
returns text
language sql immutable set search_path = ''
as $$
  select nullif(left(btrim(regexp_replace(p_value, '[[:cntrl:]]', ' ', 'g')), p_max), '')
$$;

create function private.replace_lodgings(p_trip uuid, p_rows jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_row jsonb;
  v_id uuid;
  v_keep uuid[] := '{}';
begin
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 30 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_id := nullif(v_row ->> 'id', '')::uuid;
    if v_id is not null and exists (select 1 from public.lodgings l where l.id = v_id and l.trip_id = p_trip) then
      update public.lodgings set
        title = private.clean_text(v_row ->> 'title', 80),
        address = private.clean_text(v_row ->> 'address', 200),
        place_id = nullif(v_row ->> 'place_id', ''),
        lat = (v_row ->> 'lat')::double precision,
        lng = (v_row ->> 'lng')::double precision,
        coords_at = case when v_row ->> 'lat' is null then null
          when place_id is not distinct from nullif(v_row ->> 'place_id', '') then coalesce(coords_at, now())
          else now() end,
        check_in = (v_row ->> 'check_in')::date,
        check_out = (v_row ->> 'check_out')::date
      where id = v_id;
    else
      insert into public.lodgings (trip_id, title, address, place_id, lat, lng, coords_at, check_in, check_out)
      values (
        p_trip,
        private.clean_text(v_row ->> 'title', 80),
        private.clean_text(v_row ->> 'address', 200),
        nullif(v_row ->> 'place_id', ''),
        (v_row ->> 'lat')::double precision,
        (v_row ->> 'lng')::double precision,
        case when v_row ->> 'lat' is null then null else now() end,
        (v_row ->> 'check_in')::date,
        (v_row ->> 'check_out')::date
      ) returning id into v_id;
    end if;
    v_keep := v_keep || v_id;
  end loop;
  delete from public.lodgings where trip_id = p_trip and not (id = any (v_keep));
end
$$;

create function public.create_trip(p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles;
  v_trip uuid;
begin
  if v_user is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into v_profile from public.profiles where id = v_user for update;
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if (select count(*) from public.trips where owner_id = v_user) >= 100 then
    raise exception 'limit_reached' using errcode = 'P0001';
  end if;
  insert into public.trips (
    owner_id, title, party_size, home_out, airport_in, airport_out, home_back,
    out_departs_at, out_arrives_at, back_departs_at, back_arrives_at, out_flight_no, back_flight_no,
    arrival_buffer_min, departure_buffer_min, nights_override, days_override, inflight_nights
  ) values (
    v_user, private.clean_text(p ->> 'title', 40), (p ->> 'party_size')::smallint,
    p ->> 'home_out', p ->> 'airport_in', p ->> 'airport_out', p ->> 'home_back',
    (p ->> 'out_departs_at')::timestamp, (p ->> 'out_arrives_at')::timestamp,
    (p ->> 'back_departs_at')::timestamp, (p ->> 'back_arrives_at')::timestamp,
    private.clean_text(p ->> 'out_flight_no', 10), private.clean_text(p ->> 'back_flight_no', 10),
    (p ->> 'arrival_buffer_min')::smallint, (p ->> 'departure_buffer_min')::smallint,
    (p ->> 'nights_override')::smallint, (p ->> 'days_override')::smallint,
    array(select jsonb_array_elements_text(coalesce(p -> 'inflight_nights', '[]'::jsonb))::date)
  ) returning id into v_trip;
  insert into public.trip_members (trip_id, user_id, display_name, provider, role, status, approved_at)
  values (v_trip, v_user, v_profile.display_name, v_profile.provider, 'owner', 'approved', now());
  insert into public.share_links (trip_id, token) values (v_trip, private.new_token());
  perform private.replace_lodgings(v_trip, p -> 'lodgings');
  return v_trip;
end
$$;

create function private.prune_legs(p_trip uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.legs l
  where l.trip_id = p_trip and (
    l.day_index > private.trip_days(p_trip)
    or (l.from_ref like 'stop:%' and not exists (
      select 1 from public.stops s
      where s.trip_id = p_trip and s.day_index = l.day_index and 'stop:' || s.id = l.from_ref))
    or (l.to_ref like 'stop:%' and not exists (
      select 1 from public.stops s
      where s.trip_id = p_trip and s.day_index = l.day_index and 'stop:' || s.id = l.to_ref))
    or (l.from_ref like 'lodging:%' and not exists (
      select 1 from public.lodgings g where g.trip_id = p_trip and 'lodging:' || g.id = l.from_ref))
    or (l.to_ref like 'lodging:%' and not exists (
      select 1 from public.lodgings g where g.trip_id = p_trip and 'lodging:' || g.id = l.to_ref))
    or (l.from_ref like 'stop:%' and l.to_ref like 'stop:%' and not exists (
      select 1
      from (
        select s.id, lead(s.id) over (order by s.position, s.created_at, s.id) as next_id
        from public.stops s where s.trip_id = p_trip and s.day_index = l.day_index
      ) o
      where 'stop:' || o.id = l.from_ref and 'stop:' || o.next_id = l.to_ref))
    or (l.from_ref not like 'stop:%' and l.to_ref like 'stop:%' and l.to_ref <> (
      select 'stop:' || s.id from public.stops s
      where s.trip_id = p_trip and s.day_index = l.day_index
      order by s.position, s.created_at, s.id limit 1))
    or (l.from_ref like 'stop:%' and l.to_ref not like 'stop:%' and l.from_ref <> (
      select 'stop:' || s.id from public.stops s
      where s.trip_id = p_trip and s.day_index = l.day_index
      order by s.position desc, s.created_at desc, s.id desc limit 1))
    or (l.from_ref not like 'stop:%' and l.to_ref not like 'stop:%' and exists (
      select 1 from public.stops s where s.trip_id = p_trip and s.day_index = l.day_index))
  )
$$;

create function public.update_schedule(p_trip uuid, p jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_old_start date;
  v_new_start date;
  v_days integer;
begin
  perform private.require_member(p_trip);
  select out_departs_at::date into v_old_start from public.trips where id = p_trip for update;
  update public.trips set
    home_out = p ->> 'home_out',
    airport_in = p ->> 'airport_in',
    airport_out = p ->> 'airport_out',
    home_back = p ->> 'home_back',
    out_departs_at = (p ->> 'out_departs_at')::timestamp,
    out_arrives_at = (p ->> 'out_arrives_at')::timestamp,
    back_departs_at = (p ->> 'back_departs_at')::timestamp,
    back_arrives_at = (p ->> 'back_arrives_at')::timestamp,
    out_flight_no = private.clean_text(p ->> 'out_flight_no', 10),
    back_flight_no = private.clean_text(p ->> 'back_flight_no', 10),
    nights_override = null,
    days_override = null,
    inflight_nights = array(select jsonb_array_elements_text(coalesce(p -> 'inflight_nights', '[]'::jsonb))::date)
  where id = p_trip
  returning out_departs_at::date into v_new_start;
  perform private.replace_lodgings(p_trip, p -> 'lodgings');
  v_days := private.trip_days(p_trip);
  update public.stops s set
    day_index = v_days,
    position = s.position + 1000 * s.day_index
  where s.trip_id = p_trip and s.day_index > v_days;
  delete from public.day_settings where trip_id = p_trip and day_index > v_days;
  update public.expenses e set
    day_index = least(e.day_index, v_days),
    spent_on = v_new_start + (least(e.day_index, v_days) - 1)
  where e.trip_id = p_trip and e.day_index is not null
    and (v_new_start <> v_old_start or e.day_index > v_days);
  perform private.prune_legs(p_trip);
end
$$;

create function public.add_stop(p_trip uuid, p_day integer, p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_pos integer;
begin
  perform private.require_member(p_trip);
  perform 1 from public.trips where id = p_trip for update;
  if p_day < 1 or p_day > private.trip_days(p_trip) then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if (select count(*) from public.stops where trip_id = p_trip and day_index = p_day) >= 30 then
    raise exception 'limit_reached' using errcode = 'P0001';
  end if;
  select coalesce(max(position) + 1, 0) into v_pos
  from public.stops where trip_id = p_trip and day_index = p_day;
  insert into public.stops (
    trip_id, day_index, position, title, address, category, stay_min, place_id, lat, lng, coords_at, hours, hours_at
  ) values (
    p_trip, p_day, v_pos,
    private.clean_text(p ->> 'title', 80), private.clean_text(p ->> 'address', 200),
    coalesce(p ->> 'category', 'etc'), coalesce((p ->> 'stay_min')::smallint, 60::smallint),
    nullif(p ->> 'place_id', ''),
    (p ->> 'lat')::double precision, (p ->> 'lng')::double precision,
    case when p ->> 'lat' is null then null else now() end,
    case when jsonb_typeof(p -> 'hours') = 'object' then p -> 'hours' end,
    case when jsonb_typeof(p -> 'hours') = 'object' then now() end
  ) returning id into v_id;
  perform private.prune_legs(p_trip);
  return v_id;
end
$$;

create function public.arrange_day(p_trip uuid, p_day integer, p_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip);
  perform 1 from public.trips where id = p_trip for update;
  if p_day < 1 or p_day > private.trip_days(p_trip)
    or cardinality(p_ids) > 30
    or cardinality(p_ids) <> (select count(distinct x) from unnest(p_ids) x)
    or cardinality(p_ids) <> (select count(*) from public.stops s where s.trip_id = p_trip and s.id = any (p_ids))
    or exists (
      select 1 from public.stops s
      where s.trip_id = p_trip and s.day_index = p_day and not (s.id = any (p_ids)))
  then
    raise exception 'stale_order' using errcode = 'P0001';
  end if;
  update public.stops s set day_index = p_day, position = o.ord - 1
  from unnest(p_ids) with ordinality as o (id, ord)
  where s.id = o.id and s.trip_id = p_trip;
  perform private.prune_legs(p_trip);
end
$$;

create function private.after_stop_delete()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_trip uuid;
begin
  for v_trip in select distinct trip_id from removed loop
    if exists (select 1 from public.trips where id = v_trip) then
      perform private.prune_legs(v_trip);
    end if;
  end loop;
  return null;
end
$$;
create trigger stops_deleted after delete on public.stops
  referencing old table as removed
  for each statement execute function private.after_stop_delete();

create function private.before_leg_delete()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.expenses where leg_id = old.id and leg_state = 'auto';
  return old;
end
$$;
create trigger legs_deleted before delete on public.legs
  for each row execute function private.before_leg_delete();

create function public.set_leg(p_trip uuid, p_day integer, p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_leg uuid;
  v_expense uuid;
  v_fare numeric := (p ->> 'fare_amount')::numeric;
  v_date date;
begin
  perform private.require_member(p_trip);
  select out_departs_at::date + (p_day - 1) into v_date from public.trips where id = p_trip for update;
  if p_day < 1 or p_day > private.trip_days(p_trip) then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  insert into public.legs (
    trip_id, day_index, from_ref, to_ref, mode, duration_min, distance_m, fare_amount, fare_currency,
    fare_source, source, transfers, steps, path, path_at, updated_at
  ) values (
    p_trip, p_day, p ->> 'from_ref', p ->> 'to_ref', p ->> 'mode', (p ->> 'duration_min')::integer,
    (p ->> 'distance_m')::integer, v_fare, p ->> 'fare_currency', p ->> 'fare_source', p ->> 'source',
    (p ->> 'transfers')::smallint,
    case when jsonb_typeof(p -> 'steps') = 'array' then p -> 'steps' end,
    p ->> 'path', case when p ->> 'path' is null then null else now() end, now()
  )
  on conflict (trip_id, day_index, from_ref, to_ref) do update set
    mode = excluded.mode, duration_min = excluded.duration_min, distance_m = excluded.distance_m,
    fare_amount = excluded.fare_amount, fare_currency = excluded.fare_currency,
    fare_source = excluded.fare_source, source = excluded.source, transfers = excluded.transfers,
    steps = excluded.steps, path = excluded.path, path_at = excluded.path_at, updated_at = now()
  returning id into v_leg;
  perform private.prune_legs(p_trip);
  if not exists (select 1 from public.legs where id = v_leg) then
    raise exception 'stale_order' using errcode = 'P0001';
  end if;
  if coalesce(v_fare, 0) > 0 and p ->> 'fx_rate' is not null then
    insert into public.expenses (
      trip_id, title, category, amount, currency, day_index, spent_on, fx_rate, fx_date, krw_amount,
      leg_id, leg_state, original_amount, estimated
    ) values (
      p_trip, private.clean_text(p ->> 'expense_title', 60), 'transport', v_fare, p ->> 'fare_currency',
      p_day, v_date, (p ->> 'fx_rate')::numeric, (p ->> 'fx_date')::date,
      round(v_fare * (p ->> 'fx_rate')::numeric), v_leg, 'auto', v_fare, p ->> 'fare_source' = 'estimate'
    )
    on conflict (leg_id) where leg_id is not null do update set
      title = excluded.title, amount = excluded.amount, currency = excluded.currency,
      fx_rate = excluded.fx_rate, fx_date = excluded.fx_date, fx_manual = false,
      krw_amount = excluded.krw_amount, original_amount = excluded.original_amount,
      estimated = excluded.estimated
    where public.expenses.leg_state = 'auto'
    returning id into v_expense;
    if v_expense is not null then
      insert into public.expense_shares (expense_id, trip_id, member_id)
      select v_expense, p_trip, m.id from public.trip_members m
      where m.trip_id = p_trip and m.status = 'approved'
        and not exists (select 1 from public.expense_shares s where s.expense_id = v_expense)
      on conflict do nothing;
    end if;
  else
    delete from public.expenses where leg_id = v_leg and leg_state = 'auto';
  end if;
  return v_leg;
end
$$;

create function public.save_expense(p_trip uuid, p_id uuid, p jsonb, p_members uuid[])
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_day integer := (p ->> 'day_index')::integer;
  v_payer uuid := (p ->> 'payer_id')::uuid;
  v_start date;
  v_known uuid[] := '{}';
begin
  perform private.require_member(p_trip);
  select out_departs_at::date into v_start from public.trips where id = p_trip for update;
  if v_day is not null and (v_day < 1 or v_day > private.trip_days(p_trip)) then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if v_id is not null then
    select array(
      select s.member_id from public.expense_shares s where s.expense_id = v_id and s.trip_id = p_trip
      union
      select e.payer_id from public.expenses e where e.id = v_id and e.trip_id = p_trip and e.payer_id is not null
    ) into v_known;
  end if;
  if coalesce(cardinality(p_members), 0) = 0 or exists (
    select 1 from unnest(p_members || v_payer) x
    where x is not null and not exists (
      select 1 from public.trip_members m
      where m.id = x and m.trip_id = p_trip and (m.status = 'approved' or m.id = any (v_known)))
  ) then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if v_id is null then
    if (select count(*) from public.expenses where trip_id = p_trip) >= 1000 then
      raise exception 'limit_reached' using errcode = 'P0001';
    end if;
    insert into public.expenses (
      trip_id, title, category, amount, currency, day_index, spent_on, payer_id, fx_rate, fx_date, fx_manual, krw_amount
    ) values (
      p_trip, private.clean_text(p ->> 'title', 60), p ->> 'category', (p ->> 'amount')::numeric, p ->> 'currency',
      v_day, case when v_day is null then (p ->> 'spent_on')::date else v_start + (v_day - 1) end,
      v_payer, (p ->> 'fx_rate')::numeric, (p ->> 'fx_date')::date, (p ->> 'fx_manual')::boolean,
      round((p ->> 'amount')::numeric * (p ->> 'fx_rate')::numeric)
    ) returning id into v_id;
  else
    update public.expenses e set
      title = private.clean_text(p ->> 'title', 60),
      category = p ->> 'category',
      leg_state = case
        when e.leg_state = 'auto' and (
          e.amount <> (p ->> 'amount')::numeric or e.currency <> p ->> 'currency'
          or e.title <> private.clean_text(p ->> 'title', 60) or e.category <> p ->> 'category'
          or e.day_index is distinct from v_day)
        then 'edited' else e.leg_state end,
      estimated = e.estimated and e.amount = (p ->> 'amount')::numeric and e.currency = p ->> 'currency',
      amount = (p ->> 'amount')::numeric,
      currency = p ->> 'currency',
      day_index = v_day,
      spent_on = case when v_day is null then (p ->> 'spent_on')::date else v_start + (v_day - 1) end,
      payer_id = v_payer,
      fx_rate = (p ->> 'fx_rate')::numeric,
      fx_date = (p ->> 'fx_date')::date,
      fx_manual = (p ->> 'fx_manual')::boolean,
      krw_amount = round((p ->> 'amount')::numeric * (p ->> 'fx_rate')::numeric)
    where e.id = v_id and e.trip_id = p_trip;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    delete from public.expense_shares where expense_id = v_id;
  end if;
  insert into public.expense_shares (expense_id, trip_id, member_id)
  select distinct v_id, p_trip, x from unnest(p_members) x;
  return v_id;
end
$$;

create function public.refresh_expense_rate(p_expense uuid, p_rate numeric, p_date date)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.expenses set
    fx_rate = p_rate, fx_date = p_date, krw_amount = round(amount * p_rate)
  where id = p_expense and not fx_manual and currency <> 'KRW';
end
$$;

create function public.set_my_name(p_name text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_name text := private.clean_text(p_name, 20);
begin
  if auth.uid() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if v_name is null then raise exception 'invalid_input' using errcode = '22023'; end if;
  update public.profiles set display_name = v_name where id = auth.uid();
  update public.trip_members set display_name = v_name where user_id = auth.uid();
end
$$;

create function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  delete from public.trips where owner_id = auth.uid();
  delete from public.trip_members m where m.user_id = auth.uid() and m.status = 'pending';
  update public.trip_members set status = 'left', display_name = '탈퇴한 일행' where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end
$$;

create function public.rotate_share_link(p_trip uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare v_token text := private.new_token();
begin
  perform private.require_owner(p_trip);
  insert into public.share_links (trip_id, token) values (p_trip, v_token)
  on conflict (trip_id) do update set token = excluded.token, created_at = now();
  return v_token;
end
$$;

create function public.request_join(p_token text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip uuid;
  v_profile public.profiles;
  v_status text;
begin
  select * into v_profile from public.profiles where id = auth.uid();
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
  select trip_id into v_trip from public.share_links where token = p_token;
  if v_trip is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform 1 from public.trips where id = v_trip for update;
  if (select count(*) from public.trip_members where trip_id = v_trip and status = 'pending') >= 30 then
    raise exception 'limit_reached' using errcode = 'P0001';
  end if;
  insert into public.trip_members (trip_id, user_id, display_name, provider, color)
  values (
    v_trip, v_profile.id, v_profile.display_name, v_profile.provider,
    (select count(*) % 20 from public.trip_members where trip_id = v_trip)
  )
  on conflict (trip_id, user_id) do update set
    status = case when public.trip_members.status = 'left' then 'pending' else public.trip_members.status end,
    requested_at = case when public.trip_members.status = 'left' then now() else public.trip_members.requested_at end
  returning status into v_status;
  return jsonb_build_object('trip_id', v_trip, 'status', v_status);
end
$$;

create function public.approve_member(p_member uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_trip uuid;
begin
  select trip_id into v_trip from public.trip_members where id = p_member and status = 'pending';
  if v_trip is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.require_owner(v_trip);
  perform 1 from public.trips where id = v_trip for update;
  if (select count(*) from public.trip_members where trip_id = v_trip and status = 'approved') >= 20 then
    raise exception 'limit_reached' using errcode = 'P0001';
  end if;
  update public.trip_members set status = 'approved', approved_at = now() where id = p_member;
  update public.trips t set party_size = greatest(
    t.party_size,
    (select count(*) from public.trip_members m where m.trip_id = v_trip and m.status = 'approved'))
  where t.id = v_trip;
end
$$;

create function private.retire_member(p_member uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.pack_items set assignee_id = null where assignee_id = p_member;
  delete from public.pack_items where owner_member_id = p_member and scope = 'personal';
  if exists (select 1 from public.expense_shares where member_id = p_member)
    or exists (select 1 from public.expenses where payer_id = p_member)
    or exists (select 1 from public.pack_items where owner_member_id = p_member) then
    update public.trip_members set status = 'left' where id = p_member;
  else
    delete from public.trip_members where id = p_member;
  end if;
end
$$;

create function public.remove_member(p_member uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_row public.trip_members;
begin
  select * into v_row from public.trip_members where id = p_member and role <> 'owner';
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.require_owner(v_row.trip_id);
  perform private.retire_member(p_member);
end
$$;

create function public.leave_trip(p_trip uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_row public.trip_members;
begin
  select * into v_row from public.trip_members
  where trip_id = p_trip and user_id = auth.uid() and role <> 'owner' and status <> 'left';
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
  perform private.retire_member(v_row.id);
end
$$;

create function public.my_pending_trips()
returns table (id uuid, title text, starts_on date, ends_on date, owner_name text, owner_color smallint)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.title, t.out_departs_at::date, t.back_arrives_at::date, o.display_name, o.color
  from public.trip_members m
  join public.trips t on t.id = m.trip_id
  join public.trip_members o on o.trip_id = t.id and o.role = 'owner'
  where m.user_id = auth.uid() and m.status = 'pending'
  order by t.out_departs_at
$$;

create function private.mask_ref(p_ref text)
returns text
language sql immutable set search_path = ''
as $$
  select case when p_ref like 'lodging:%' then 'lodging' else p_ref end
$$;

create function public.get_shared_trip(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_trip public.trips; v_viewer text;
begin
  if p_token is null or char_length(p_token) <> 32 then return null; end if;
  select t.* into v_trip from public.trips t
  join public.share_links l on l.trip_id = t.id where l.token = p_token;
  if not found then return null; end if;
  select m.status into v_viewer from public.trip_members m
  where m.trip_id = v_trip.id and m.user_id = auth.uid();
  return jsonb_build_object(
    'title', v_trip.title,
    'viewer_status', v_viewer,
    'trip_id', case when v_viewer = 'approved' then v_trip.id end,
    'owner_name', (select display_name from public.trip_members where trip_id = v_trip.id and role = 'owner'),
    'starts_on', v_trip.out_departs_at::date,
    'ends_on', v_trip.back_arrives_at::date,
    'arrives_on', v_trip.out_arrives_at::date,
    'departs_on', v_trip.back_departs_at::date,
    'airport_in', v_trip.airport_in,
    'airport_out', v_trip.airport_out,
    'first_start_min', extract(hour from v_trip.out_arrives_at) * 60 + extract(minute from v_trip.out_arrives_at)
      + v_trip.arrival_buffer_min,
    'nights_override', v_trip.nights_override,
    'days_override', v_trip.days_override,
    'inflight_nights', to_jsonb(v_trip.inflight_nights),
    'money_display', v_trip.money_display,
    'lodging_nights', coalesce((
      select jsonb_agg(jsonb_build_object('check_in', g.check_in, 'check_out', g.check_out) order by g.check_in)
      from public.lodgings g where g.trip_id = v_trip.id), '[]'::jsonb),
    'day_settings', coalesce((
      select jsonb_agg(jsonb_build_object('day_index', d.day_index, 'start_min', d.start_min))
      from public.day_settings d where d.trip_id = v_trip.id), '[]'::jsonb),
    'stops', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'day_index', s.day_index, 'position', s.position, 'title', s.title, 'address', s.address,
        'category', s.category, 'stay_min', s.stay_min, 'lat', s.lat, 'lng', s.lng, 'hours', s.hours
      ) order by s.day_index, s.position, s.created_at, s.id)
      from public.stops s where s.trip_id = v_trip.id), '[]'::jsonb),
    'legs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day_index', l.day_index, 'from_ref', private.mask_ref(l.from_ref), 'to_ref', private.mask_ref(l.to_ref),
        'mode', l.mode, 'duration_min', l.duration_min, 'fare_amount', l.fare_amount,
        'fare_currency', l.fare_currency, 'fare_source', l.fare_source, 'transfers', l.transfers,
        'path', case when l.from_ref like 'lodging:%' or l.to_ref like 'lodging:%' then null else l.path end
      ))
      from public.legs l where l.trip_id = v_trip.id), '[]'::jsonb)
  );
end
$$;

create function public.consume_quota(
  p_sku text, p_user uuid, p_daily integer, p_monthly integer, p_user_daily integer
)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_now timestamp := now() at time zone 'America/Los_Angeles';
  v_day text := 'day:' || p_sku || ':' || to_char(v_now, 'YYYY-MM-DD');
  v_month text := 'month:' || p_sku || ':' || to_char(v_now, 'YYYY-MM');
  v_mine text := 'user:' || p_sku || ':' || p_user || ':' || to_char(v_now, 'YYYY-MM-DD');
begin
  perform pg_advisory_xact_lock(hashtext('quota:' || p_sku));
  if coalesce((select used from public.api_usage where bucket = v_day), 0) >= p_daily
    or coalesce((select used from public.api_usage where bucket = v_month), 0) >= p_monthly
    or coalesce((select used from public.api_usage where bucket = v_mine), 0) >= p_user_daily then
    return false;
  end if;
  insert into public.api_usage (bucket, used) values (v_day, 1), (v_month, 1), (v_mine, 1)
  on conflict (bucket) do update set used = public.api_usage.used + 1, updated_at = now();
  return true;
end
$$;

create function public.store_stop_place(p_stop uuid, p_lat double precision, p_lng double precision, p_hours jsonb)
returns void
language sql security definer set search_path = ''
as $$
  update public.stops set
    lat = coalesce(p_lat, lat), lng = coalesce(p_lng, lng),
    coords_at = case when p_lat is null then coords_at else now() end,
    hours = coalesce(p_hours, hours),
    hours_at = case when p_hours is null then hours_at else now() end
  where id = p_stop
$$;

create function public.store_lodging_place(p_lodging uuid, p_lat double precision, p_lng double precision)
returns void
language sql security definer set search_path = ''
as $$
  update public.lodgings set lat = p_lat, lng = p_lng, coords_at = now() where id = p_lodging
$$;

create function private.purge_google_data()
returns void
language sql security definer set search_path = ''
as $$
  delete from public.google_cache where expires_at < now();
  delete from public.api_usage where updated_at < now() - interval '70 days';
  update public.stops set lat = null, lng = null, coords_at = null
    where place_id is not null and coords_at < now() - interval '29 days';
  update public.lodgings set lat = null, lng = null, coords_at = null
    where place_id is not null and coords_at < now() - interval '29 days';
  update public.legs set path = null, path_at = null
    where source = 'google' and path_at < now() - interval '29 days';
  update public.stops set hours = null, hours_at = null where hours_at < now() - interval '2 days';
$$;

create function private.announce()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_trip uuid;
begin
  if tg_op = 'DELETE' then
    for v_trip in select distinct trip_id from old_rows loop
      perform realtime.send('{}'::jsonb, 'changed', 'trip:' || v_trip, true);
    end loop;
  else
    for v_trip in select distinct trip_id from new_rows loop
      perform realtime.send('{}'::jsonb, 'changed', 'trip:' || v_trip, true);
    end loop;
  end if;
  return null;
end
$$;

do $$
declare v_table text;
begin
  foreach v_table in array array[
    'trip_members', 'lodgings', 'day_settings', 'stops', 'legs', 'expenses', 'pack_items'
  ] loop
    execute format('create trigger announce_insert after insert on public.%I referencing new table as new_rows for each statement execute function private.announce()', v_table);
    execute format('create trigger announce_update after update on public.%I referencing new table as new_rows for each statement execute function private.announce()', v_table);
    execute format('create trigger announce_delete after delete on public.%I referencing old table as old_rows for each statement execute function private.announce()', v_table);
  end loop;
end
$$;

create function private.announce_trip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send('{}'::jsonb, 'changed', 'trip:' || new.id, true);
  return null;
end
$$;
create trigger announce_update after update on public.trips
  for each row execute function private.announce_trip();

create function private.limit_pack()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'pack_items' and (select count(*) from public.pack_items where trip_id = new.trip_id) >= 2000 then
    raise exception 'limit_reached' using errcode = 'P0001';
  end if;
  if tg_table_name = 'pack_categories' and (
    select count(*) from public.pack_categories where owner_member_id = new.owner_member_id) >= 20 then
    raise exception 'limit_reached' using errcode = 'P0001';
  end if;
  return new;
end
$$;
create trigger pack_items_limit before insert on public.pack_items
  for each row execute function private.limit_pack();
create trigger pack_categories_limit before insert on public.pack_categories
  for each row execute function private.limit_pack();

revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon;

grant execute on function
  public.create_trip(jsonb),
  public.update_schedule(uuid, jsonb),
  public.add_stop(uuid, integer, jsonb),
  public.arrange_day(uuid, integer, uuid[]),
  public.set_leg(uuid, integer, jsonb),
  public.save_expense(uuid, uuid, jsonb, uuid[]),
  public.set_my_name(text),
  public.delete_my_account(),
  public.rotate_share_link(uuid),
  public.request_join(text),
  public.approve_member(uuid),
  public.remove_member(uuid),
  public.leave_trip(uuid),
  public.my_pending_trips()
to authenticated;
grant execute on function public.get_shared_trip(text) to anon, authenticated;
grant execute on function
  public.consume_quota(text, uuid, integer, integer, integer),
  public.store_stop_place(uuid, double precision, double precision, jsonb),
  public.store_lodging_place(uuid, double precision, double precision),
  public.refresh_expense_rate(uuid, numeric, date)
to service_role;

create extension if not exists pg_cron;
select cron.schedule('purge-google-data', '17 18 * * *', 'select private.purge_google_data()');
