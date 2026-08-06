function joinReasons(reasons) {
  if (reasons.length === 1) return reasons[0];
  return reasons.join("，");
}

function removeTerminalFullStop(value) {
  return `${value ?? ""}`.replace(/[。.]+$/u, "");
}

function joinRerollReason(reason) {
  if (!reason) return "小狗又翻了一杯";
  return `${reason.startsWith("小狗") ? "又翻了一杯" : "小狗又翻了一杯"}，${reason}`;
}

export function formatRecommendationExplanation(explanation, fallbackReason) {
  const reasons = Array.isArray(explanation?.reasons)
    ? explanation.reasons.filter((reason) => reason !== "换个口味看看").slice(0, 2)
    : [];
  const isReroll = explanation?.reasons?.includes("换个口味看看") ?? false;

  if (reasons.length === 0) {
    const reason = removeTerminalFullStop(fallbackReason);
    return isReroll ? joinRerollReason(reason) : reason;
  }

  const reason = joinReasons(reasons);
  return isReroll ? joinRerollReason(reason) : reason;
}
