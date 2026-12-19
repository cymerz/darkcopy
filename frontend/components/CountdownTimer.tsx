'use client';
import { useContext, useLayoutEffect, useState } from 'react';
import { ExpiryDeadline } from './event-horizon/Expiry';
import { formatRemainingTime } from '@/lib/utils';

export function CountdownTimer({ remainingSeconds }: { remainingSeconds: number }) {
  const sharedDeadline = useContext(ExpiryDeadline);
  const [seconds, setSeconds] = useState(remainingSeconds);
  useLayoutEffect(() => {
    const deadline = sharedDeadline ?? Date.now() + remainingSeconds * 1000;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (left > 0) timer = setTimeout(tick, left <= 60 ? 1000 : ((left % 60) + 1) * 1000);
    };
    tick();
    window.addEventListener('pageshow', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pageshow', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [remainingSeconds, sharedDeadline]);
  return (
    <span className="dv-time" role="timer">
      {seconds > 0 && seconds < 60
        ? `${seconds} second${seconds === 1 ? '' : 's'} remaining`
        : formatRemainingTime(seconds)}
    </span>
  );
}
export default CountdownTimer;
