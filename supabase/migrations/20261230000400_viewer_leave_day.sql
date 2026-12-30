do $$
declare v_source text;
begin
  v_source := pg_get_functiondef('public.get_shared_trip(text)'::regprocedure);
  v_source := replace(
    v_source,
    '''departs_on'', v_trip.back_departs_at::date',
    '''departs_on'', greatest(v_trip.out_arrives_at::date, (v_trip.back_departs_at - make_interval(mins => v_trip.departure_buffer_min))::date)'
  );
  if position('greatest(v_trip.out_arrives_at' in v_source) = 0 then
    raise exception 'get_shared_trip changed';
  end if;
  execute v_source;
end
$$;
