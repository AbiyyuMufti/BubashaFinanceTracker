-- A harmless call the keep-alive worker can make with the public key, so the free project is not paused.
-- It reads nothing; anonymous users still get no table access.
create function public.keep_alive() returns boolean language sql stable as $$ select true $$;
revoke execute on function public.keep_alive() from public;
grant execute on function public.keep_alive() to anon, authenticated;
