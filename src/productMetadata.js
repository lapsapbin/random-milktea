export function getKnownSweetnessLevel(product) {
  const sweetnessLevel = product?.sweetnessLevel;
  return Number.isFinite(sweetnessLevel) ? sweetnessLevel : null;
}
