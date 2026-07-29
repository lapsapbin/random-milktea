# V0.4.0 Stage 2: Feedback Adapter

Stage 2 introduces a pure recommendation adapter that translates explicit
`liked` and `disliked` responses into bounded product weight adjustments. It
does not change the database schema or connect feedback to the live
recommendation pipeline yet.

## Boundary

```mermaid
flowchart LR
  A["selection_feedback"] --> B["feedback history enrichment"]
  C["selections + products"] --> B
  B --> D["buildFeedbackProfile"]
  D --> E["applyFeedbackToProducts"]
  E -. "Stage 3" .-> F["filterProducts"]
```

`selection_feedback` stores ownership, sentiment, and `selection_id`.
Recommendation features such as `product_id`, category, flavors, and taste
profiles come from the referenced selection and the current product catalog.
Stage 3 will perform that read/composition step. The Stage 2 adapter stays
independent from Supabase and accepts already enriched feedback history.

An enriched feedback entry may provide product metadata directly, under
`selection`, or under `product`. For example:

```js
{
  selection_id: "feedback-selection-uuid",
  sentiment: "liked",
  selection: {
    product_id: "linlee-lemon-tea",
    category: "fruit-tea",
    flavors: ["lemon"],
    tasteProfiles: ["refreshing"]
  }
}
```

## `buildFeedbackProfile(feedbackHistory)`

The function returns:

```js
{
  likedSignals: [],
  dislikedSignals: []
}
```

Each valid history row becomes at most one signal. A signal contains the
available product id, category, flavors, and deterministic taste profiles.
Duplicate rows with the same `selection_id` are ignored after the first row,
matching the database's one-row-per-selection contract. Invalid sentiments or
rows without recommendation features do not create signals.

## `applyFeedbackToProducts(products, feedbackProfile)`

The function returns a new array containing new product objects. It never
changes the supplied product array or product objects.

Rules:

- the first matching liked signal adds `+3`;
- additional matching liked signals may raise the total feedback bonus to the
  `+4` cap;
- each matching disliked signal applies `-5`;
- adjusted weight never falls below `1`, so feedback cannot remove a product;
- no feedback leaves every V0.3 product value unchanged;
- existing `memoryInfluence` metadata is preserved.

A feedback row matches a product once when its product id, category, flavor,
or taste profile matches. Multiple matching features from one feedback row do
not multiply its adjustment.

## Priority guarantees

The adapter preserves the intended ordering:

1. restrictions remain outside this adapter and will continue filtering after
   the adapter in Stage 3;
2. an existing explicit positive preference cannot be reduced by negative
   feedback;
3. an existing explicit disliked-flavor penalty cannot be reversed by liked
   feedback;
4. feedback only changes the temporary `baseWeight`;
5. weighted random selection remains the final step.

Stage 2 does not import or modify `recommendation.js`.
