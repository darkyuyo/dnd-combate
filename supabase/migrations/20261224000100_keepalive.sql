-- Supabase pausa los proyectos gratuitos tras 7 días sin actividad. Un cron diario de Vercel
-- (api/keepalive.ts) llama a esta función: una consulta mínima que no lee ni escribe datos.
create function public.keepalive()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$ select true $$;

revoke execute on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;
