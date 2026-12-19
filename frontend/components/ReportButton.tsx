'use client';

import { Busy } from '@/components/LoadingSkeleton';

import { useState, useEffect, useRef } from 'react';
import { Turnstile } from '@marsidev/react-turnstile';
import { submitReport } from '@/lib/api';
import { APIError, REPORT_REASONS } from '@/lib/types';
import type { ReportResourceType } from '@/lib/types';

interface ReportButtonProps {
  resourceType: ReportResourceType;
  slug: string;
}

type SubmitState = 'idle' | 'submitting' | 'done' | 'error';

export function ReportButton({ resourceType, slug }: ReportButtonProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState(REPORT_REASONS[0].value);
  const [details, setDetails] = useState('');
  const [state, setState] = useState<SubmitState>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const captchaPassed = turnstileToken !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);
  const close = () => {
    if (state === 'submitting') return;
    setOpen(false);
    setReason(REPORT_REASONS[0].value);
    setDetails('');
    setState('idle');
    setMessage(null);
    setTurnstileToken(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state === 'submitting') return;
    if (!captchaPassed) return;
    setState('submitting');
    setMessage(null);
    try {
      const res = await submitReport({
        resourceType,
        slug,
        reason,
        details,
        turnstileToken: turnstileToken!,
      });
      setState('done');
      setMessage(res.message || 'Report submitted. Thank you.');
    } catch (err) {
      setState('error');
      setMessage(
        err instanceof APIError
          ? err.status === 429
            ? 'Too many reports.'
            : err.message
          : 'Failed to send report.',
      );
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="dv-report">
        Report
      </button>
      {open && (
        <dialog
          ref={ref}
          aria-labelledby="report-title"
          className="dv-card dv-dialog"
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
        >
          <h2 id="report-title">Report content</h2>
          {state === 'done' ? (
            <>
              <p role="status">{message}</p>
              <button className="dv-action" onClick={close}>
                Close
              </button>
            </>
          ) : (
            <form onSubmit={handleSubmit}>
              <label>
                Reason
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={state === 'submitting'}
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Details (optional)
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  disabled={state === 'submitting'}
                />
              </label>
              {state === 'error' && <p role="alert">{message}</p>}
              {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? (
                <Turnstile
                  siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                  onSuccess={setTurnstileToken}
                  onExpire={() => setTurnstileToken(null)}
                  onError={() => setTurnstileToken(null)}
                  options={{ theme: 'auto', size: 'flexible' }}
                />
              ) : (
                <p>Verification is unavailable. Reports cannot be submitted right now.</p>
              )}
              <div className="dv-actions">
                <button type="button" className="dv-action" onClick={close} disabled={state === 'submitting'}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="dc-primary"
                  disabled={state === 'submitting' || !captchaPassed}
                >
                  {state === 'submitting' ? <Busy inline label="Sending" /> : 'Submit report'}
                </button>
              </div>
            </form>
          )}
        </dialog>
      )}
    </>
  );
}
export default ReportButton;
