-- V0.3.0 Stage 1: additive Personal Memory data layer.
-- This migration does not alter the existing selections columns or insert flow.

create table public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  preferred_categories text[] not null default '{}',
  preferred_taste_profiles text[] not null default '{}',
  preferred_flavors text[] not null default '{}',
  disliked_flavors text[] not null default '{}',
  preferred_sweetness_level text,
  preferred_temperature text,
  onboarding_completed_at timestamptz,
  preference_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_preferences_sweetness_allowed check (
    preferred_sweetness_level is null
    or preferred_sweetness_level in ('low', 'normal', 'sweet', 'any')
  ),
  constraint user_preferences_temperature_allowed check (
    preferred_temperature is null
    or preferred_temperature in ('ice', 'hot', 'any')
  ),
  constraint user_preferences_version_positive check (preference_version >= 1)
);

comment on table public.user_preferences is
  'Explicit long-term preferences for one authenticated anonymous user.';
comment on column public.user_preferences.preference_version is
  'Version of the preference payload shape for future compatible migrations.';

create table public.selection_feedback (
  selection_id uuid primary key
    references public.selections (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  sentiment text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint selection_feedback_sentiment_allowed check (
    sentiment in ('liked', 'disliked')
  )
);

comment on table public.selection_feedback is
  'One explicit liked or disliked response for a confirmed selection.';

create or replace function public.set_personal_memory_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_user_preferences_updated_at
before update on public.user_preferences
for each row execute function public.set_personal_memory_updated_at();

create trigger set_selection_feedback_updated_at
before update on public.selection_feedback
for each row execute function public.set_personal_memory_updated_at();

alter table public.user_preferences enable row level security;
alter table public.selection_feedback enable row level security;

create policy "Users can read their own preferences"
on public.user_preferences
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can insert their own preferences"
on public.user_preferences
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own preferences"
on public.user_preferences
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can read their own feedback"
on public.selection_feedback
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can insert their own feedback"
on public.selection_feedback
for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.selections
    where selections.id = selection_feedback.selection_id
      and selections.user_id = (select auth.uid())
  )
);

create policy "Users can update their own feedback"
on public.selection_feedback
for update
to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.selections
    where selections.id = selection_feedback.selection_id
      and selections.user_id = (select auth.uid())
  )
);

-- Personal Memory needs recent history, but users still cannot read anyone
-- else's selections. The existing insert policy remains unchanged.
create policy "Users can read their own selections"
on public.selections
for select
to authenticated
using ((select auth.uid()) = user_id);

revoke all on table public.user_preferences from anon, authenticated;
revoke all on table public.selection_feedback from anon, authenticated;

grant select, insert, update on table public.user_preferences to authenticated;
grant select, insert, update on table public.selection_feedback to authenticated;
grant select on table public.selections to authenticated;
