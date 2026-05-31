import React from 'react';

/**
 * Custom React hook to check features allowed for the given bookingType.
 * Supports: 'fixed-package' and 'custom-package'.
 */
export function useFeatureGuard(bookingType) {
  const isCustom = bookingType === 'custom-package';
  const isFixed = bookingType === 'fixed-package';
  
  return {
    isCustom,
    isFixed,
    showNegotiation: isCustom,
    showBudget: isCustom,
    showCustomPlanBrief: isCustom,
    showDynamicSimulator: isCustom,
    showTimelineHistory: isCustom,
    showDiscussChanges: isCustom
  };
}

/**
 * FeatureGuard component for conditional rendering.
 * Renders its children only if bookingType satisfies the rules.
 */
export function FeatureGuard({ bookingType, customOnly = false, fixedOnly = false, fallback = null, children }) {
  const features = useFeatureGuard(bookingType);
  
  if (customOnly && !features.isCustom) {
    return fallback;
  }
  
  if (fixedOnly && !features.isFixed) {
    return fallback;
  }
  
  return <>{children}</>;
}
