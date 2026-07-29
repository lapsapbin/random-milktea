import {
  applyFeedbackToProducts,
  buildFeedbackProfile,
} from "./feedbackAdapter.js";
import { adjustProductsWithMemory } from "./memoryAdapter.js";

export function adjustProductsForRecommendation({
  products,
  memory,
  feedbackHistory,
}) {
  const memoryAdjustedProducts = adjustProductsWithMemory(
    memory,
    products,
  );
  const feedbackProfile = buildFeedbackProfile(feedbackHistory);

  return applyFeedbackToProducts(
    memoryAdjustedProducts,
    feedbackProfile,
  );
}
