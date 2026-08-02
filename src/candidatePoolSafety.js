export const CANDIDATE_POOL_STATUSES = Object.freeze({
  EMPTY: "empty",
  SINGLE: "single",
  LIMITED: "limited",
  NORMAL: "normal",
});

const EMPTY_POOL_MESSAGE =
  "这几个条件放在一起有点难找，少选一个再试试";
const SINGLE_POOL_MESSAGE =
  "现在只有这一杯符合条件，也可以返回少选一个条件";
const LIMITED_POOL_MESSAGE =
  "现在只有两杯符合条件，也可以返回少选一个条件";

export function getCandidatePoolStatus(candidateCount) {
  if (!Number.isFinite(candidateCount) || candidateCount <= 0) {
    return CANDIDATE_POOL_STATUSES.EMPTY;
  }
  if (candidateCount === 1) {
    return CANDIDATE_POOL_STATUSES.SINGLE;
  }
  if (candidateCount === 2) {
    return CANDIDATE_POOL_STATUSES.LIMITED;
  }
  return CANDIDATE_POOL_STATUSES.NORMAL;
}

export function getCandidatePoolMessage(status) {
  if (status === CANDIDATE_POOL_STATUSES.EMPTY) {
    return EMPTY_POOL_MESSAGE;
  }
  if (status === CANDIDATE_POOL_STATUSES.SINGLE) {
    return SINGLE_POOL_MESSAGE;
  }
  if (status === CANDIDATE_POOL_STATUSES.LIMITED) {
    return LIMITED_POOL_MESSAGE;
  }
  return "";
}

export function resolveCandidatePool(candidates, selectProduct) {
  const safeCandidates = Array.isArray(candidates) ? candidates : [];
  const status = getCandidatePoolStatus(safeCandidates.length);
  const canRecommend = status !== CANDIDATE_POOL_STATUSES.EMPTY;
  const product =
    canRecommend && typeof selectProduct === "function"
      ? selectProduct(safeCandidates)
      : null;

  return {
    status,
    candidateCount: safeCandidates.length,
    candidates: safeCandidates,
    canRecommend,
    product,
    message: getCandidatePoolMessage(status),
    destination: canRecommend ? "result" : "restrictions",
  };
}
