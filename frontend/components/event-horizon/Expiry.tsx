'use client';
import { useLegacyView } from '@/components/ViewMode';

import Link from 'next/link';
import { createContext, useEffect, useState, type ReactNode } from 'react';
import { Workspace, Icon } from './Workspace';

type Props = {
  seconds?: number | null;
  expiresAt?: string | null;
  kind: 'Paste' | 'File';
  children?: ReactNode;
};

export const ExpiryDeadline = createContext<number | null>(null);

// No network requests: re-reading a one-time paste could consume it.
export function Expiry({ seconds, expiresAt, kind, children }: Props) {
  const legacy = useLegacyView();
  const absolute = Date.parse(expiresAt ?? '');
  const [startedAt] = useState(() => Date.now());
  const relative = seconds != null ? startedAt + seconds * 1000 : Infinity;
  const deadline = Number.isFinite(absolute) ? Math.min(absolute, relative) : relative;
  const [expired, setExpired] = useState(
    () => (seconds != null && seconds <= 0) || (Number.isFinite(absolute) && absolute <= Date.now()),
  );
  useEffect(() => {
    if (expired || !Number.isFinite(deadline)) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      const left = deadline - Date.now();
      if (left <= 0) setExpired(true);
      else timer = setTimeout(check, Math.min(left, 2147483647));
    };
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, [deadline, expired]);

  if (!expired && (seconds == null || seconds > 0)) {
    const value = Number.isFinite(deadline) ? deadline : null;
    return <ExpiryDeadline.Provider value={value}>{children}</ExpiryDeadline.Provider>;
  }
  if (legacy)
    return (
      <section role="status" className="py-20 text-center space-y-5 uppercase font-mono">
        <h1 className="text-xl text-secondary">{kind} Expired</h1>
        <p>This link is no longer available.</p>
        <Link className="text-secondary underline" href="/">
          Back to Home
        </Link>
      </section>
    );
  return (
    <Workspace viewer>
      <section className="dv-card dv-expired" role="status">
        <div className="dv-symbol" data-motion="expired" aria-hidden="true">
          <Icon name="clock" />
          <i />
          <i />
          <i />
          <i />
        </div>
        <h1>{kind} Expired</h1>
        <p>This {kind.toLowerCase()} is no longer available. Ask the sender for a new link.</p>
        <Link href="/" className="dc-primary">
          Back to Home
        </Link>
      </section>
    </Workspace>
  );
}
