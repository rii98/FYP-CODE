// Single source of truth for the fixed-package advance amount.
//
// Rule:
//   1. If the package has an explicit `advanceAmount` set by the admin, use it.
//   2. Otherwise fall back to 20% of the total price, capped at Rs. 5,000.
//
// Every place that needs the advance (package detail, planner sidebar, planner
// submit) must use this helper so the figure is always consistent.
export const resolveAdvanceAmount = (pkg, total) => {
  const explicit = Number(pkg?.advanceAmount || 0);
  if (explicit > 0) {
    return explicit;
  }
  const base = Number(total ?? pkg?.price ?? 0);
  if (!base || base <= 0) {
    return 0;
  }
  return Math.min(Math.round(base * 0.2), 5000);
};

export default resolveAdvanceAmount;
