function joinReasons(reasons) {
  if (reasons.length === 1) return reasons[0];
  if (reasons.length === 2) return `${reasons[0]}，也因为${reasons[1]}`;

  return `${reasons.slice(0, -1).join("、")}，也因为${reasons.at(-1)}`;
}

function removeTerminalFullStop(value) {
  return `${value ?? ""}`.replace(/[。.]+$/u, "");
}

export function formatRecommendationExplanation(explanation, fallbackReason) {
  const reasons = Array.isArray(explanation?.reasons)
    ? explanation.reasons.filter((reason) => reason !== "换个口味看看").slice(0, 3)
    : [];
  const isReroll = explanation?.reasons?.includes("换个口味看看") ?? false;

  if (reasons.length === 0) {
    const reason = removeTerminalFullStop(fallbackReason);
    return isReroll
      ? `这次换个口味看看。${reason}`
      : reason;
  }

  const prefix = isReroll ? "这次换个口味，" : "";
  return `${prefix}因为${joinReasons(reasons)}`;
}
