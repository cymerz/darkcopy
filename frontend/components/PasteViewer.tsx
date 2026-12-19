'use client';

import { Workspace, Icon } from './event-horizon/Workspace';
import { Busy } from '@/components/LoadingSkeleton';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { default as DOMPurifyType } from 'dompurify';
import { CopyButton } from '@/components/CopyButton';
import { CountdownTimer } from '@/components/CountdownTimer';
import { stageFork } from './event-horizon/fork';
import { Expiry } from './event-horizon/Expiry';
import { ReportButton } from '@/components/ReportButton';
import { forkPaste, getPaste } from '@/lib/api';
import { APIError } from '@/lib/types';
import type { PasteViewResponse } from '@/lib/types';
import { formatRelativeTime, getFileExtension } from '@/lib/utils';
import { decryptText } from '@/lib/crypto';

interface PasteViewerProps {
  paste: PasteViewResponse;
}

function buildDownloadFilename(title: string, slug: string, extension: string): string {
  const base = title.trim() || `paste-${slug}`;
  const sanitized = base
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_')
    .replace(/^[._]+|[._]+$/g, '');
  return `${sanitized || `paste-${slug}`}${extension}`;
}

// Map Chroma (dracula-like) hex colors to semantic token classes.
// The result is colored via CSS variables in globals.css so light/dark mode work.
const CHROMA_TOKENS: Record<string, string> = {
  '#ff79c6': 'tok-kw',
  '#f1fa8c': 'tok-str',
  '#6272a4': 'tok-com',
  '#50fa7b': 'tok-fn',
  '#bd93f9': 'tok-lit',
  '#8be9fd': 'tok-type',
  '#ffb86c': 'tok-num',
  '#f8f8f2': 'tok-base',
  '#44475a': 'tok-punct',
};

function themeHighlight(html: string): string {
  return html.replace(/color:\s*(#[0-9a-fA-F]{3,8})/g, (_m, hex) => {
    const cls = CHROMA_TOKENS[hex.toLowerCase()];
    return cls ? `color: rgb(var(--${cls}))` : 'color: inherit';
  });
}

export function PasteViewer({ paste }: PasteViewerProps) {
  return (
    <Expiry key={paste.slug} kind="Paste" seconds={paste.remaining_seconds} expiresAt={paste.expires_at}>
      <Workspace viewer>
        <ActivePaste paste={paste} />
      </Workspace>
    </Expiry>
  );
}

function ActivePaste({ paste }: PasteViewerProps) {
  const title = paste.title.trim() || 'Untitled';
  const [wrap, setWrap] = useState(false);
  const [problem, setProblem] = useState('');
  const [showHighlighting, setShowHighlighting] = useState(true);

  const [revealed, setRevealed] = useState(!paste.burn_after_read || !!paste.content);
  const [revealing, setRevealing] = useState(false);
  const [contentState, setContentState] = useState(paste.content);

  const [decryptionKey, setDecryptionKey] = useState('');
  const [customKeyInput, setCustomKeyInput] = useState('');
  const [decryptionError, setDecryptionError] = useState<string | null>(null);
  const [decryptedContent, setDecryptedContent] = useState<string | null>(null);
  const [highlightedHtml, setHighlightedHtml] = useState(paste.highlighted_html);

  const [DOMPurify, setDOMPurify] = useState<typeof DOMPurifyType | null>(null);

  const router = useRouter();
  const [isForking, setIsForking] = useState(false);

  useEffect(() => {
    import('dompurify').then((mod) => setDOMPurify(() => mod.default));
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      const match = hash.match(/#key=([a-zA-Z0-9_-]+)/);
      if (match) {
        setDecryptionKey(match[1]);
      }
    };
    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    let live = true;
    if (paste.is_encrypted && decryptionKey && contentState) {
      decryptText(contentState, decryptionKey)
        .then((decrypted) => {
          if (!live) return;
          setDecryptedContent(decrypted);
          setDecryptionError(null);
        })
        .catch(() => {
          if (!live) return;
          setDecryptedContent(null);
          setDecryptionError('Failed to decrypt. The key might be incorrect.');
        });
    }
    return () => {
      live = false;
    };
  }, [paste.is_encrypted, decryptionKey, contentState]);

  const handleManualDecrypt = (e: React.FormEvent) => {
    e.preventDefault();
    if (customKeyInput.trim()) {
      setDecryptionKey(customKeyInput.trim());
    }
  };

  const handleReveal = async () => {
    if (revealing) return;
    setProblem('');
    setRevealing(true);
    try {
      const fullPaste = await getPaste(paste.slug, false);
      setContentState(fullPaste.content);
      setHighlightedHtml(fullPaste.highlighted_html);
      setRevealed(true);
    } catch (err) {
      setProblem(
        err instanceof APIError && [404, 410].includes(err.status)
          ? 'This paste is no longer available.'
          : 'Could not reveal the paste. Check your connection.',
      );
    } finally {
      setRevealing(false);
    }
  };

  const handleFork = async () => {
    if (isForking) return;
    setProblem('');
    setIsForking(true);
    try {
      const data = await forkPaste(paste.slug);
      stageFork(data);
      router.push('/new?fork=1');
    } catch (err) {
      const msg = err instanceof APIError ? err.message : 'Failed to load paste for forking';
      setProblem(msg);
      setIsForking(false);
    }
  };

  const displayContent = decryptedContent ?? contentState;
  const lineCount = Math.max(1, displayContent.split('\n').length);
  const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1);

  const handleDownload = () => {
    const extension = getFileExtension(paste.language);
    const filename = buildDownloadFilename(paste.title, paste.slug, extension);
    const blob = new Blob([displayContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  if (!revealed)
    return (
      <section className="dv-card">
        <div className="dv-symbol">
          <Icon name="clock" />
        </div>
        <h1>One-time paste</h1>
        <p>Revealing this paste uses its only view. Copy anything you need before leaving this page.</p>
        {problem && <p role="alert">{problem}</p>}
        <button type="button" className="dc-primary" disabled={revealing} onClick={handleReveal}>
          {revealing ? <Busy inline label="Revealing" /> : 'Reveal paste'}
        </button>
      </section>
    );
  if (paste.is_encrypted && decryptedContent === null)
    return (
      <section className="dv-card">
        <div className="dv-symbol">
          <Icon name="lock" />
        </div>
        <h1>Encrypted paste</h1>
        {decryptionKey && !decryptionError ? (
          <Busy label="Decrypting on this device" />
        ) : (
          <>
            <p>Enter the key to decrypt the text on this device.</p>
            <form onSubmit={handleManualDecrypt}>
              <label>
                Decryption key
                <input
                  type="password"
                  autoComplete="off"
                  required
                  value={customKeyInput}
                  onChange={(e) => setCustomKeyInput(e.target.value)}
                />
              </label>
              {decryptionError && <p role="alert">{decryptionError}</p>}
              <button className="dc-primary" type="submit">
                Decrypt paste
              </button>
            </form>
          </>
        )}
      </section>
    );
  const canHighlight = Boolean(highlightedHtml) && !paste.is_encrypted;
  const sharePath = '/' + encodeURIComponent(paste.slug);
  return (
    <article className="dv-view">
      <div className="dv-head">
        <div>
          <h1>{title}</h1>
          <div className="dv-meta">
            <time dateTime={paste.created_at} suppressHydrationWarning>
              {formatRelativeTime(paste.created_at)}
            </time>
            <span>
              {paste.views ?? 0} {paste.views === 1 ? 'view' : 'views'}
            </span>
            {paste.burn_after_read ? (
              <span>One-time view</span>
            ) : paste.remaining_seconds != null ? (
              <CountdownTimer remainingSeconds={paste.remaining_seconds} />
            ) : paste.expires_at ? (
              <time dateTime={paste.expires_at}>Expires {new Date(paste.expires_at).toUTCString()}</time>
            ) : (
              <span>No expiry</span>
            )}
          </div>
        </div>
        <div className="dv-actions">
          {!paste.burn_after_read && (
            <CopyButton
              action={paste.is_encrypted ? 'Copy link with key' : 'Copy link'}
              content={() =>
                window.location.origin +
                sharePath +
                (paste.is_encrypted ? '#key=' + encodeURIComponent(decryptionKey) : '')
              }
            />
          )}
          <CopyButton action="Copy text" content={displayContent} />
        </div>
      </div>
      <div className="dv-panel">
        <div className="dv-tools">
          <span>{paste.language === 'plaintext' ? 'Plain text' : paste.language}</span>
          {canHighlight && (
            <button
              type="button"
              onClick={() => setShowHighlighting((v) => !v)}
              aria-pressed={showHighlighting}
            >
              Highlight
            </button>
          )}
          <button type="button" onClick={() => setWrap((v) => !v)} aria-pressed={wrap}>
            <Icon name="wrap" />
            Wrap
          </button>
        </div>
        <div className="dv-code" data-wrap={wrap} tabIndex={0} role="region" aria-label="Paste content">
          {!wrap && (
            <div aria-hidden="true" className="dv-numbers">
              {lineNumbers.join('\n')}
            </div>
          )}
          {canHighlight && showHighlighting && DOMPurify ? (
            <div
              className="darkcopy-code"
              dangerouslySetInnerHTML={{
                __html: themeHighlight(
                  DOMPurify.sanitize(highlightedHtml, {
                    ALLOWED_TAGS: ['pre', 'code', 'span', 'br', 'div'],
                    ALLOWED_ATTR: ['style', 'class'],
                  }),
                ),
              }}
            />
          ) : (
            <pre>{displayContent}</pre>
          )}
        </div>
        <div className="dv-stats">
          {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {displayContent.length} characters
        </div>
      </div>
      <div className="dv-actions dv-bottom">
        <button onClick={handleDownload}>
          <Icon name="download" />
          Download
        </button>
        {!paste.burn_after_read && !paste.is_encrypted && (
          <>
            <a href={`/api/raw${sharePath}`} target="_blank" rel="noopener noreferrer">
              Raw
            </a>
            <Link prefetch={false} href={`/qr?path=${encodeURIComponent(sharePath)}`}>
              QR code
            </Link>
            <button onClick={handleFork} disabled={isForking}>
              {isForking ? <Busy inline label="Loading" /> : 'Fork'}
            </button>
          </>
        )}
        <ReportButton resourceType="paste" slug={paste.slug} />
      </div>
      {problem && <p role="alert">{problem}</p>}
    </article>
  );
}
export default PasteViewer;
