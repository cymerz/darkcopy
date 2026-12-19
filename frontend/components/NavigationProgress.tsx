/** Mounted only by the active Suspense fallback. No timers or simulated percentages. */
export function NavigationProgress() {
  return <div className="eh-progress" aria-hidden="true" />;
}
