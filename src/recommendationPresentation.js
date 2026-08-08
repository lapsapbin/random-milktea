function joinReasons(reasons) {
  if (reasons.length === 1) return reasons[0];

  const flavorMatches = reasons.map((reason) =>
    reason.match(/^这杯带一点(.+)味$/u),
  );
  if (flavorMatches.every(Boolean)) {
    return `这杯里有${flavorMatches.map((match) => match[1]).join("和")}风味`;
  }

  return reasons.join("，");
}

function removeTerminalFullStop(value) {
  return `${value ?? ""}`.replace(/[。.]+$/u, "");
}

export function buildRecommendationReasonList({
  dynamicReasons = [],
  memoryReasons = [],
  initialMatchReason = "",
} = {}) {
  const rerollMarkers = dynamicReasons.filter(
    (reason) => reason === "换个口味看看",
  );
  const productObservations = dynamicReasons.filter(
    (reason) => reason !== "换个口味看看",
  );
  const [primaryMemoryReason, ...remainingMemoryReasons] = memoryReasons;

  return [
    ...rerollMarkers,
    primaryMemoryReason,
    initialMatchReason,
    ...remainingMemoryReasons,
    ...productObservations,
  ].filter(Boolean);
}

export function formatRecommendationExplanation(explanation, fallbackReason) {
  const reasons = Array.isArray(explanation?.reasons)
    ? explanation.reasons.filter((reason) => reason !== "换个口味看看").slice(0, 2)
    : [];
  if (reasons.length === 0) {
    return removeTerminalFullStop(fallbackReason);
  }

  return joinReasons(reasons);
}
