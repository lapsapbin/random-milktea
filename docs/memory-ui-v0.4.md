# V0.4.0 Stage 4: Memory UI Enhancement

Stage 4 extends only the Personal Memory presentation layer. Recommendation
weights, filtering, random selection, and `recommendation.js` are unchanged.

## View model

`buildPersonalMemoryViewModel()` now exposes:

```js
{
  preferences,
  likedPatterns,
  dislikedPatterns,
  recentTrends,
  history
}
```

The existing V0.3 aliases remain available so the enhancement is additive.

## Deterministic summaries

The presentation layer uses at most the ten most recent selections.

- Category: reports a category when it appears at least twice and is strictly
  more frequent than the next category.
- Flavor: reports the most frequent flavor when it appears at least twice.
- Temperature: derives `ice` or `hot` from saved order details, with product
  temperature metadata as a fallback.
- Sweetness: derives low sugar or normal sugar from saved order details, with
  product sweetness metadata as a fallback.
- Feedback: counts liked and disliked categories and flavors from enriched
  feedback history.

Ties are resolved by stable key order. No AI or probabilistic summarization is
used.

## Fallback

No selection history displays “再多选择几次，就能看到趋势。”

If the feedback query fails, feedback patterns are cleared while explicit
preferences and recent selection history continue to render through the V0.3
memory view. The failure does not affect the recommendation pipeline.
