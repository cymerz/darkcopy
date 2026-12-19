'use client';
import { useLegacyView } from '@/components/ViewMode';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ThemeToggle } from '../ThemeToggle';

const paths = {
  download: 'M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  file: 'M6 2h8l5 5v15H5V2h1m8 0v6h5M9 13h6m-6 4h4',
  check: 'M4 12l5 5L20 6',
  code: 'M8 6 2 12l6 6m8-12 6 6-6 6M14 3l-4 18',
  up: 'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',
  down: 'M7 10l5 5 5-5',
  go: 'M5 19 19 5M6 5h13v13',
  wrap: 'M3 5h18M3 11h14a4 4 0 0 1 0 8h-5m3-3-3 3 3 3M3 18h4',
  expand: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  exit: 'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  link: 'M10 14l4-4M7 11l-3 3a4.3 4.3 0 0 0 6 6l3-3M17 13l3-3a4.3 4.3 0 0 0-6-6l-3 3',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14m5 12 5 5',
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="dc-icon" aria-hidden="true" viewBox="0 0 24 24">
      <path d={paths[name]} />
    </svg>
  );
}

function guard(event: { preventDefault: () => void }) {
  const busy = document.querySelector('.dc-shell [data-busy="true"]');
  if (busy || document.querySelector('.dc-shell [data-draft="true"]')) {
    if (
      !window.confirm(busy ? 'Leave while sharing? The transfer may be interrupted.' : 'Discard this draft?')
    )
      event.preventDefault();
  }
}

export function Workspace({
  upload = false,
  viewer = false,
  page = false,
  children,
}: {
  upload?: boolean;
  viewer?: boolean;
  page?: boolean;
  children: ReactNode;
}) {
  if (useLegacyView())
    return viewer || page ? (
      <>{children}</>
    ) : (
      <section>
        <h1 className="font-display text-headline-lg text-secondary mb-6 break-words">
          {'>'} {upload ? 'UPLOAD_FILE.SYS' : 'INITIALIZE_PASTE.EXE'}
        </h1>
        {children}
      </section>
    );
  return (
    <section className="dc-page">
      <header className="dc-nav">
        <Link onNavigate={guard} className="dc-brand" href="/">
          <svg aria-hidden="true" viewBox="0 0 36 36" width="33" height="33">
            <path fill="currentColor" d="M4 11 18 3l14 8-14 8Z" />
            <path
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinejoin="round"
              fill="none"
              d="m4 18 14 8 14-8M4 25l14 8 14-8"
            />
          </svg>
          DarkCopy
        </Link>
        <nav aria-label="Workspace">
          <Link
            onNavigate={guard}
            href="/new"
            aria-current={!viewer && !page && !upload ? 'page' : undefined}
          >
            <Icon name="code" />
            New paste
          </Link>
          <Link onNavigate={guard} href="/upload" aria-current={upload ? 'page' : undefined}>
            <Icon name="up" />
            Upload file
          </Link>
        </nav>
        <ThemeToggle />
      </header>
      <div className={upload ? 'dc-shell dc-upload' : 'dc-shell'}>
        {!viewer && !page && <h1 className="sr-only">{upload ? 'Upload file' : 'Create paste'}</h1>}
        {children}
      </div>
    </section>
  );
}
