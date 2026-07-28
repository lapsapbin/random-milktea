# V0.3.0 Personal Memory

V0.3.0 Stage 1 adds the data-layer foundation for long-term user memory,
Stage 2 adds an optional first-visit preference onboarding flow, and Stage 3
adds a bounded memory influence layer. The anonymous user flow from V0.2.1
remains unchanged when memory is skipped or unavailable.

## Architecture

```mermaid
flowchart TD
  A["Supabase anonymous user"] --> B["memoryService"]
  B --> C["user_preferences"]
  B --> D["selection_feedback"]
  B --> E["selections (own recent history)"]
```

The Supabase anonymous `auth.users.id` remains the stable owner key. Clearing
the browser session can create a new anonymous identity, so memory is tied to
that Supabase identity rather than to a device-independent account.

## Data model

### `public.user_preferences`

One row per user, keyed by `user_id`.

| Column | Purpose |
| --- | --- |
| `preferred_categories` | Explicitly preferred product categories |
| `preferred_taste_profiles` | Profiles such as refreshing, sweet, or rich |
| `preferred_flavors` | Explicitly liked flavors |
| `disliked_flavors` | Explicitly disliked flavors |
| `preferred_sweetness_level` | `low`, `normal`, `sweet`, `any`, or unset |
| `preferred_temperature` | `ice`, `hot`, `any`, or unset |
| `onboarding_completed_at` | Optional completion time for future onboarding |
| `preference_version` | Payload schema version, starting at `1` |
| `created_at`, `updated_at` | Audit timestamps |

Arrays default to empty arrays. Empty values mean “not learned or not stated”
rather than a negative preference.

### `public.selection_feedback`

One feedback row per `selection_id`. `sentiment` is constrained to `liked` or
`disliked`. The row also stores `user_id` so RLS can enforce ownership without
exposing another user's feedback.

The existing `public.selections` table and its insert behavior are unchanged.
Stage 1 only adds a narrowly scoped SELECT policy so an authenticated anonymous
user can retrieve their own recent selections.

## RLS security

RLS is enabled on both new tables.

- `authenticated` users may SELECT, INSERT, and UPDATE only rows where
  `user_id = auth.uid()`.
- Feedback INSERT and UPDATE also verify that the referenced selection belongs
  to the same authenticated user.
- No policy grants access to another user's preferences or feedback.
- No DELETE policy is exposed in Stage 1.
- `anon` receives no table privileges.
- `selections` remains protected; the new SELECT policy only returns the
  current user's rows.

Supabase anonymous users use the `authenticated` database role after sign-in,
so these policies remain compatible with the existing automatic anonymous
authentication flow.

## `memoryService` responsibilities

`src/services/memoryService.js` is the only new frontend data-access boundary.
It provides:

- `getUserPreferences(userId)`
- `upsertUserPreferences(userId, preferences)`
- `getRecentSelections(userId, limit)`
- `getSelectionFeedback(userId)`
- `upsertSelectionFeedback(payload)`

The service does not read DOM state, update application state, or influence
recommendation weights. Reads return `null` or `[]` when the Supabase client or
anonymous identity is unavailable, preserving the existing local experience.
Writes fail explicitly when persistence is unavailable so callers cannot
mistake a local fallback for a successful cloud save.

## Stage 2 onboarding

After anonymous authentication succeeds, the frontend reads
`user_preferences` through `memoryService`.

- Existing preferences are loaded into application memory.
- A user without preferences sees an optional home-page entry.
- The onboarding form collects categories, taste profiles, sweetness, and
  temperature.
- Saving upserts one `user_preferences` row.
- Skipping performs no database write and immediately returns to the original
  home flow.
- A memory read or write failure never blocks the V0.2.1 recommendation flow.

Stage 2 still does not use these values in recommendation scoring.

## Stage 3 recommendation influence

`src/services/memoryAdapter.js` sits immediately before the existing
recommendation entry point:

```mermaid
flowchart LR
  A["products"] --> B["memoryAdapter"]
  C["user_preferences"] --> B
  D["recent selections"] --> B
  B --> E["filterProducts"]
  E --> F["existing weighted random"]
```

The adapter returns the original `products` array when no memory exists. With
memory, it creates temporary product copies with a bounded `baseWeight`
adjustment and `memoryInfluence` explanation metadata. It never mutates
`products.js` and never removes a product.

Influence limits:

- explicit preferences: up to `+3`;
- recent categories and flavors: up to `+1`;
- combined positive memory bonus: up to `+4`;
- disliked flavors: `-2` each, capped at `-4`;
- adjusted `baseWeight`: never below `1`.

Current goal and restriction filtering still runs after the adapter. A memory
bonus therefore cannot bypass caffeine, sweetness, ice, dairy, price, goal, or
availability rules. If preferences or history cannot be loaded, the exact
V0.2.1 products and weighting path are used.

## Stage 4 user-visible memory

The “我的口味” entry opens an additional mobile-first page without changing
the home-to-recommendation flow.

```mermaid
flowchart TD
  A["user_preferences"] --> C["memoryService"]
  B["selections"] --> C
  C --> D["Personal Memory view model"]
  D --> E["我的口味 UI"]
```

The page shows:

- explicit categories, taste profiles, sweetness, and temperature;
- up to ten recent selections with product, brand, and time;
- simple deterministic trends based on repeated category, refreshing, and
  low-sugar signals.

Trend summaries do not use AI. They only count existing product metadata,
`selected_goal`, and the saved `order_details` snapshot. Opening the page
refreshes both data sources through `memoryService`; partial or complete query
failure keeps cached data visible and does not affect the recommendation flow.

## Stage boundaries

Not implemented yet:

- automatic preference learning;
- feedback controls;
- cross-device identity or registered accounts.
