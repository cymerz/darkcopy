'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { Background } from './Background';

type Props = {
  seconds?: number | null;
  expiresAt?: string | null;
  kind: 'Paste' | 'File';
  children?: ReactNode;
};

// No network requests: re-reading a one-time paste could consume it.
export function Expiry({ seconds, expiresAt, kind, children }: Props) {
  const absolute = Date.parse(expiresAt ?? '');
  const [expired, setExpired] = useState(() =>
    (seconds != null && seconds <= 0) || (Number.isFinite(absolute) && absolute <= Date.now()),
  );
  useEffect(() => {
    const relative = seconds != null ? Date.now() + seconds * 1000 : Infinity;
    const deadline = Number.isFinite(absolute) ? Math.min(absolute, relative) : relative;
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
  }, [seconds, absolute, expired]);

  if (!expired && (seconds == null || seconds > 0)) return children;
  return (
    <section className="mx-auto max-w-2xl space-y-5 text-center" role="status">
      <Background compact state="expired" />
      <h1 className="text-3xl font-bold">{kind} Expired</h1>
      <p>This {kind.toLowerCase()} is no longer available.</p>
      <Link href="/" className="inline-flex items-center min-h-[44px] text-secondary underline">Back to Home</Link>
    </section>
  );
}
