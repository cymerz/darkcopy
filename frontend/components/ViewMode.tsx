'use client';
import { createContext, useEffect, useContext, type ReactNode } from 'react';
const Classic = createContext(false);
export function ViewMode({ legacy, children }: { legacy: boolean; children: ReactNode }) {
  useEffect(() => {
    // Keep mode out of shared links without reloading a potentially one-time resource.
    const url = new URL(window.location.href);
    const modes = url.searchParams.getAll('view');
    if (modes.length !== 1 || modes[0] !== (legacy ? 'legacy' : 'modern')) return;
    url.searchParams.delete('view');
    window.history.replaceState(window.history.state, '', url.href);
  }, [legacy]);
  return <Classic.Provider value={legacy}>{children}</Classic.Provider>;
}
export function useLegacyView() {
  return useContext(Classic);
}
