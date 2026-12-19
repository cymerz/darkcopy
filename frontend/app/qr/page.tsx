'use client';

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'qrcode';
import { RouteLoading } from '@/components/LoadingSkeleton';
import { Workspace, Icon } from '@/components/event-horizon/Workspace';
import { useLegacyView } from '@/components/ViewMode';

const subscribe = () => () => {};
function QRFromPath() {
  const path = useSearchParams()?.get('path') ?? '';
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => '',
  );
  const initial = origin && /^\/(?![\/\\])/.test(path) ? origin + path : '';
  return <QRGeneratorContent key={initial} initial={initial} />;
}

function QRGeneratorContent({ initial }: { initial: string }) {
  const legacy = useLegacyView();
  const [text, setText] = useState(initial);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hasText = Boolean(text.trim());
  function edit(value: string) {
    if (value === text) return;
    setReady(false);
    setError('');
    setText(value);
  }
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !text.trim()) return;
    let active = true;
    QRCode.toCanvas(canvas, text, { width: 768, margin: 4, errorCorrectionLevel: 'M' })
      .then(() => {
        // The renderer pins inline px sizes; CSS owns the rendered size.
        if (active) {
          canvas.style.width = '100%';
          canvas.style.height = 'auto';
          setReady(true);
        }
      })
      .catch(() => {
        if (active) setError('Could not create a QR code. Try shorter text.');
      });
    return () => {
      active = false;
    };
  }, [text]);
  function handleDownload() {
    if (!ready || !canvasRef.current) return;
    try {
      const a = document.createElement('a');
      a.href = canvasRef.current.toDataURL('image/png');
      a.download = 'darkcopy-qr.png';
      a.click();
    } catch {
      setError('Could not save the image. Please try again.');
    }
  }
  const preview = hasText && (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="QR code"
      hidden={!ready}
      style={{ maxWidth: '100%', width: '100%', height: 'auto' }}
    />
  );
  if (!legacy)
    return (
      <Workspace viewer>
        <section className="dc-qr">
          <div className="dc-qr-edit">
            <h1>QR code generator</h1>
            <p>Turn a link or text into a scannable code.</p>
            <label htmlFor="qr-input">Link or text</label>
            <input
              id="qr-input"
              type="text"
              ref={input}
              value={text}
              onChange={(e) => edit(e.target.value)}
              placeholder="Paste a link or type a message"
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="none"
            />
            {error && <p role="alert">{error}</p>}
            <div className="dc-qr-buttons">
              <button type="button" className="dc-primary" onClick={handleDownload} disabled={!ready}>
                <Icon name="download" />
                Download PNG
              </button>
              <button
                type="button"
                className="dv-action"
                disabled={!text}
                onClick={() => {
                  edit('');
                  input.current?.focus();
                }}
              >
                Clear
              </button>
            </div>
            <small>
              <Icon name="lock" />
              Generated on this device
            </small>
          </div>
          <div className="dc-qr-output">
            <div className="dc-qr-frame">
              {preview}
              {!ready && (
                <div className="dc-qr-empty">
                  <svg
                    aria-hidden="true"
                    width="52"
                    height="52"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 13v4h4v4m3-8v4m-8 3h2m5 1h2M5 6.5h3m8 0h3M5 17.5h3" />
                  </svg>
                  <span>QR preview</span>
                </div>
              )}
            </div>
            <span aria-live="polite">
              {ready
                ? 'PNG · 768 × 768 px'
                : error
                  ? 'Preview unavailable'
                  : hasText
                    ? 'Generating…'
                    : 'Waiting for input'}
            </span>
          </div>
        </section>
      </Workspace>
    );
  return (
    <div className="space-y-6 max-w-xl mx-auto">
      {/* Terminal-style header */}
      <div className="border-2 border-secondary bg-secondary/5 px-4 py-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-success-green animate-terminal-blink" />
            </div>
            <h1 className="font-mono text-sm text-secondary uppercase tracking-wider">
              {'>'} QR_GENERATOR.SYS
            </h1>
          </div>
          <span className="text-label-caps text-outline">STATUS: ONLINE</span>
        </div>
      </div>

      <div className="border-2 border-surface-variant bg-surface-container-lowest p-6 space-y-6">
        {/* Input Form */}
        <div className="space-y-2">
          <label htmlFor="qr-input" className="text-label-caps text-outline block">
            ENTER URL OR TEXT
          </label>
          <input
            id="qr-input"
            type="text"
            value={text}
            onChange={(e) => edit(e.target.value)}
            placeholder="https://example.com/..."
            className="w-full bg-terminal-bg border-2 border-surface-variant px-4 py-2.5 font-mono text-sm text-on-surface focus:border-secondary transition-colors"
          />
        </div>

        {/* QR Code Output Screen */}
        <div className="border-2 border-surface-variant bg-terminal-bg p-2 sm:p-6 flex flex-col items-center justify-center min-h-[340px] rounded-lg">
          {text.trim() ? (
            <div className="space-y-4 flex flex-col items-center max-w-full">
              <div className="max-w-full bg-white p-3 rounded-lg border-2 border-surface-variant">
                {preview}
              </div>
              {error && (
                <p role="alert" className="text-xs font-mono text-danger-red uppercase tracking-wider">
                  ERROR: {error}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs font-mono text-outline uppercase tracking-wider">AWAITING INPUT...</p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!ready}
            className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 border-2 border-secondary text-secondary font-mono font-bold text-sm uppercase tracking-wider transition-all duration-200 hover:bg-secondary hover:text-on-fill hover:shadow-[0_0_20px_rgba(76,215,246,0.4)] active:translate-y-[2px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            DOWNLOAD QR CODE
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center border-2 border-surface-variant text-on-surface-variant font-mono text-sm uppercase tracking-wider transition-all hover:border-secondary hover:text-secondary px-6"
          >
            BACK TO HOME
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function QRGeneratorPage() {
  return (
    <Suspense fallback={<RouteLoading variant="qr" label="Loading QR generator" />}>
      <QRFromPath />
    </Suspense>
  );
}
