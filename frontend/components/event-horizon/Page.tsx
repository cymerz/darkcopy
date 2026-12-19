'use client';
import type { ReactNode } from 'react';
import { Workspace } from './Workspace';

// Shared chrome for documentation, search, terms and admin pages.
// Classic mode keeps each page's original markup untouched.
export function Page({ children }: { children: ReactNode }) {
  return <Workspace page>{children}</Workspace>;
}
