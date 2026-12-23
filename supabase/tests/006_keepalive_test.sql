begin;
select plan(2);

set local role anon;
select is(public.keepalive(), true, 'anon puede llamar a keepalive');
select throws_ok(
  $$ select count(*) from public.rooms $$,
  '42501',
  null,
  'keepalive no abre la lectura de tablas a anon'
);

select * from finish();
rollback;
