create function private.member_id(p_trip uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select m.id from public.trip_members m
  where m.trip_id = p_trip and m.user_id = (select auth.uid()) and m.status = 'approved'
$$;

create function private.is_member(p_trip uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.member_id(p_trip) is not null
$$;

create function private.is_owner(p_trip uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.trips t where t.id = p_trip and t.owner_id = (select auth.uid())
  )
$$;

create function private.require_member(p_trip uuid)
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare v_member uuid := private.member_id(p_trip);
begin
  if v_member is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return v_member;
end
$$;

create function private.require_owner(p_trip uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_owner(p_trip) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end
$$;

grant execute on function private.member_id(uuid), private.is_member(uuid), private.is_owner(uuid) to authenticated;

create function private.topic_trip(p_topic text)
returns uuid
language sql immutable set search_path = ''
as $$
  select case when p_topic ~ '^trip:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then substring(p_topic from 6)::uuid end
$$;
grant execute on function private.topic_trip(text) to authenticated;

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.share_links enable row level security;
alter table public.lodgings enable row level security;
alter table public.day_settings enable row level security;
alter table public.stops enable row level security;
alter table public.legs enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.pack_categories enable row level security;
alter table public.pack_items enable row level security;
alter table public.google_cache enable row level security;
alter table public.api_usage enable row level security;
alter table public.fx_rates enable row level security;

revoke all on all tables in schema public from anon, authenticated;

grant select on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()));

grant select, delete on public.trips to authenticated;
grant update (title, party_size, arrival_buffer_min, departure_buffer_min, nights_override, days_override, money_display)
  on public.trips to authenticated;
create policy trips_read on public.trips for select to authenticated using (private.is_member(id));
create policy trips_edit on public.trips for update to authenticated
  using (private.is_member(id)) with check (private.is_member(id));
create policy trips_remove on public.trips for delete to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.trip_members to authenticated;
create policy members_read on public.trip_members for select to authenticated
  using (private.is_member(trip_id));

grant select on public.share_links to authenticated;
create policy links_read on public.share_links for select to authenticated
  using (private.is_member(trip_id));

grant select on public.lodgings to authenticated;
create policy lodgings_read on public.lodgings for select to authenticated
  using (private.is_member(trip_id));

grant select, insert, update, delete on public.day_settings to authenticated;
create policy day_settings_all on public.day_settings for all to authenticated
  using (private.is_member(trip_id)) with check (private.is_member(trip_id));

grant select, delete on public.stops to authenticated;
grant update (title, address, memo, category, stay_min) on public.stops to authenticated;
create policy stops_read on public.stops for select to authenticated using (private.is_member(trip_id));
create policy stops_edit on public.stops for update to authenticated
  using (private.is_member(trip_id)) with check (private.is_member(trip_id));
create policy stops_remove on public.stops for delete to authenticated using (private.is_member(trip_id));

grant select, delete on public.legs to authenticated;
create policy legs_read on public.legs for select to authenticated using (private.is_member(trip_id));
create policy legs_remove on public.legs for delete to authenticated using (private.is_member(trip_id));

grant select, delete on public.expenses to authenticated;
create policy expenses_read on public.expenses for select to authenticated using (private.is_member(trip_id));
create policy expenses_remove on public.expenses for delete to authenticated using (private.is_member(trip_id));

grant select on public.expense_shares to authenticated;
create policy shares_read on public.expense_shares for select to authenticated using (private.is_member(trip_id));

grant select, insert, delete on public.pack_categories to authenticated;
create policy pack_categories_own on public.pack_categories for all to authenticated
  using (owner_member_id = private.member_id(trip_id))
  with check (owner_member_id = private.member_id(trip_id));

grant select, insert, delete on public.pack_items to authenticated;
grant update (name, checked, assignee_id) on public.pack_items to authenticated;
create policy pack_items_read on public.pack_items for select to authenticated
  using (private.is_member(trip_id) and (scope = 'shared' or owner_member_id = private.member_id(trip_id)));
create policy pack_items_add on public.pack_items for insert to authenticated
  with check (owner_member_id = private.member_id(trip_id));
create policy pack_items_edit on public.pack_items for update to authenticated
  using (private.is_member(trip_id) and (scope = 'shared' or owner_member_id = private.member_id(trip_id)))
  with check (private.is_member(trip_id) and (scope = 'shared' or owner_member_id = private.member_id(trip_id)));
create policy pack_items_remove on public.pack_items for delete to authenticated
  using (private.is_member(trip_id) and (scope = 'shared' or owner_member_id = private.member_id(trip_id)));

grant select, insert, update, delete on
  public.google_cache, public.api_usage, public.fx_rates to service_role;

create policy trip_topic_read on realtime.messages for select to authenticated
  using (
    extension = 'broadcast'
    and private.is_member(private.topic_trip((select realtime.topic())))
  );
