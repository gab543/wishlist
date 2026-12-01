-- State singleton for Herbier. The server accesses this table with a Supabase secret key.
create table if not exists public.wishlist_state (
  id smallint primary key check (id = 1),
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.wishlist_state enable row level security;

-- The public site never queries Supabase directly. Visitors and admins use the app API.
revoke all on table public.wishlist_state from anon, authenticated;
grant select, insert, update, delete on table public.wishlist_state to service_role;

-- Reservations and purchases are stored separately so competing cart actions
-- are serialized by the unique item_id constraint in PostgreSQL.
create table if not exists public.wishlist_item_claims (
  item_id text primary key,
  member_id text not null,
  status text not null check (status in ('reserved', 'purchased')),
  updated_at timestamptz not null default now()
);

alter table public.wishlist_item_claims enable row level security;
revoke all on table public.wishlist_item_claims from anon, authenticated;
grant select, insert, update, delete on table public.wishlist_item_claims to service_role;

create or replace function public.reserve_wishlist_item(p_item_id text, p_member_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  did_reserve boolean := false;
begin
  insert into public.wishlist_item_claims (item_id, member_id, status)
  values (p_item_id, p_member_id, 'reserved')
  on conflict (item_id) do update
    set updated_at = now()
    where public.wishlist_item_claims.member_id = excluded.member_id
      and public.wishlist_item_claims.status = 'reserved'
  returning true into did_reserve;
  return coalesce(did_reserve, false);
end;
$$;

create or replace function public.purchase_wishlist_item(p_item_id text, p_member_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_rows integer;
begin
  update public.wishlist_item_claims
  set status = 'purchased', updated_at = now()
  where item_id = p_item_id and member_id = p_member_id and status = 'reserved';
  get diagnostics changed_rows = row_count;
  return changed_rows > 0;
end;
$$;

create or replace function public.release_wishlist_item(p_item_id text, p_member_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_rows integer;
begin
  delete from public.wishlist_item_claims
  where item_id = p_item_id and member_id = p_member_id and status = 'reserved';
  get diagnostics changed_rows = row_count;
  return changed_rows > 0;
end;
$$;

revoke all on function public.reserve_wishlist_item(text, text) from public, anon, authenticated;
revoke all on function public.purchase_wishlist_item(text, text) from public, anon, authenticated;
revoke all on function public.release_wishlist_item(text, text) from public, anon, authenticated;
grant execute on function public.reserve_wishlist_item(text, text) to service_role;
grant execute on function public.purchase_wishlist_item(text, text) to service_role;
grant execute on function public.release_wishlist_item(text, text) to service_role;

notify pgrst, 'reload schema';
