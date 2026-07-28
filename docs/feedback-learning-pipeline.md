# V0.4.0 Stage 3: Feedback Learning Pipeline

Stage 3 connects the feedback data and adapter layers to the existing
recommendation flow without changing `recommendation.js`.

## Runtime flow

```mermaid
flowchart TD
  A["products"] --> B["memory adjustment"]
  B --> C["feedback adjustment"]
  C --> D["existing filterProducts"]
  D --> E["existing weighted random"]

  F["selection_feedback"] --> G["feedbackHistoryAdapter"]
  H["selections"] --> G
  A --> G
  G --> C
```

`recommendationPipeline.adjustProductsForRecommendation()` owns only the two
additive adjustment steps. Goal and restriction filtering, availability, and
weighted random behavior continue to use the existing implementation.

## Feedback history enrichment

`feedbackHistoryAdapter.enrichFeedbackHistory()` combines:

- `selection_feedback.selection_id` and `sentiment`;
- `selections.product_id`;
- current product category, flavors, and tags.

Supabase feedback history also selects the related selection's `product_id`.
This allows older feedback to be enriched even when the selection is outside
the recent-selection memory window.

The enriched output includes the required `productId`, `sentiment`,
`category`, `flavors`, and `tags`. It also keeps `selectionId` so a repeated
feedback submission can replace the same in-memory signal rather than
duplicating it.

## Fallback and compatibility

- Missing feedback produces an empty profile and the same product values as
  the V0.3 memory path.
- A feedback history query failure is reported to the console and becomes an
  empty feedback history.
- A saved feedback response is merged into application memory immediately, so
  the next recommendation can use it without another page load.
- All adjustment steps return product copies.
- Feedback never removes products and cannot reduce an explicitly preferred
  product or boost a product that conflicts with an explicit dislike.
- Restrictions still run after both adapters and therefore remain highest
  priority.
