-- V0.2 Stage 2: persist one confirmed recommendation per selection.
create table public.selections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  product_name text not null,
  brand text,
  order_details jsonb,
  selected_goal text,
  restrictions jsonb,
  recommendation_mode text,
  roll_count integer not null default 0,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint selections_roll_count_nonnegative check (roll_count >= 0),
  constraint selections_status_allowed check (
    status in ('pending', 'ordered', 'delivered', 'cancelled')
  )
);

comment on table public.selections is
  'Selections confirmed by authenticated anonymous users.';
comment on column public.selections.order_details is
  'Snapshot of the chosen product order details at confirmation time.';
comment on column public.selections.restrictions is
  'Snapshot of the recommendation restrictions selected by the user.';

alter table public.selections enable row level security;

-- Anonymous Supabase users use the authenticated database role.
-- A user may insert only a row carrying their own auth user id.
create policy "Authenticated users can insert their own selections"
on public.selections
for insert
to authenticated
with check ((select auth.uid()) = user_id);

-- Keep Data API access insert-only for this stage.
revoke all on table public.selections from anon, authenticated;
grant insert on table public.selections to authenticated;
