function toStringArray(values) {
  return Array.isArray(values)
    ? values.filter((value) => typeof value === "string")
    : [];
}

function getRelatedSelection(feedback, selectionsById) {
  const selectionId =
    feedback?.selection_id ?? feedback?.selectionId ?? null;

  return (
    selectionsById.get(selectionId) ??
    feedback?.selection ??
    feedback?.selections ??
    null
  );
}

export function enrichFeedbackHistory(
  feedbackRows,
  selections,
  products,
) {
  const selectionsById = new Map(
    (Array.isArray(selections) ? selections : []).map((selection) => [
      selection.id,
      selection,
    ]),
  );
  const productsById = new Map(
    (Array.isArray(products) ? products : []).map((product) => [
      product.id,
      product,
    ]),
  );
  const seenSelections = new Set();
  const enrichedHistory = [];

  for (const feedback of Array.isArray(feedbackRows)
    ? feedbackRows
    : []) {
    if (!["liked", "disliked"].includes(feedback?.sentiment)) continue;

    const selectionId =
      feedback.selection_id ?? feedback.selectionId ?? null;
    if (selectionId && seenSelections.has(selectionId)) continue;

    const selection = getRelatedSelection(feedback, selectionsById);
    const productId =
      feedback.productId ??
      selection?.product_id ??
      selection?.productId ??
      null;
    if (!productId) continue;

    const product = productsById.get(productId);
    const metadata = product ?? selection ?? feedback;

    enrichedHistory.push({
      selectionId,
      productId,
      sentiment: feedback.sentiment,
      category: metadata?.category ?? null,
      flavors: [...toStringArray(metadata?.flavors)],
      tags: [...toStringArray(metadata?.tags)],
    });

    if (selectionId) seenSelections.add(selectionId);
  }

  return enrichedHistory;
}

export async function loadEnrichedFeedbackHistory({
  userId,
  getUserFeedbackHistory,
  selections,
  products,
  onError = () => {},
}) {
  if (!userId || typeof getUserFeedbackHistory !== "function") return [];

  try {
    const feedbackRows = await getUserFeedbackHistory(userId);
    return enrichFeedbackHistory(feedbackRows, selections, products);
  } catch (error) {
    onError(error);
    return [];
  }
}
