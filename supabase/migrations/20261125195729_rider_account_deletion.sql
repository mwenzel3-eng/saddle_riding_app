-- Auth deletion removes live Saddle School records in the same transaction.
alter table public.saddle_members
  drop constraint saddle_members_user_id_fkey,
  add constraint saddle_members_user_id_fkey
    foreign key (user_id) references auth.users(id) on delete cascade;

do $$
declare
  fk record;
begin
  for fk in
    select c.conrelid::regclass as relation, c.conname, a.attname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confdeltype = 'a'
      and c.confrelid = 'public.saddle_members'::regclass
      and cardinality(c.conkey) = 1
      and (n.nspname = 'public' and left(t.relname, 7) = 'saddle_'
        or n.nspname = 'saddle_private' and t.relname in ('community_admins', 'community_bans'))
  loop
    execute format(
      'alter table %s drop constraint %I, add constraint %I foreign key (%I) references public.saddle_members(user_id) on delete cascade',
      fk.relation, fk.conname, fk.conname, fk.attname
    );
  end loop;
end $$;

-- Preserve transaction identifiers for purchase verification and replay prevention.
alter table saddle_private.decor_receipts
  drop constraint decor_receipts_user_id_fkey,
  add constraint decor_receipts_user_id_fkey
    foreign key (user_id) references public.saddle_members(user_id) on delete set null;
