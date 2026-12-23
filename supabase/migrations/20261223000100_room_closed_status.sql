-- Sala cerrada por el DM. En su propio archivo: un valor nuevo de enum no se puede usar
-- en la misma transacción en que se agrega.
alter type public.room_status add value if not exists 'closed';
