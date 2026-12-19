'use client';

import { Busy } from '@/components/LoadingSkeleton';

import { useRef, useState, useEffect } from 'react';
import { clearFork, peekFork } from './event-horizon/fork';
import { Icon } from './event-horizon/Workspace';
import { preferredExpiry, ShareSettings } from './event-horizon/ShareSettings';
import { useDraftGuard } from './event-horizon/useDraftGuard';
import { useRouter, useSearchParams } from 'next/navigation';
import { createPaste } from '@/lib/api';
import { APIError } from '@/lib/types';
import { Background } from './event-horizon/Background';
import { CopyButton } from '@/components/CopyButton';
import type { ExpiryOption, Language } from '@/lib/types';
import { generateEncryptionKey, encryptText } from '@/lib/crypto';

interface PasteFormProps {
  languages: Language[];
  expiryOptions: ExpiryOption[];
  disabled?: boolean;
}

type Visibility = 'public' | 'unlisted' | 'password_protected';

const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'public', label: 'PUBLIC' },
  { value: 'unlisted', label: 'UNLISTED' },
  { value: 'password_protected', label: 'PROTECTED' },
];

function resolveSlug(result: { slug?: string; url?: string }): string | null {
  if (result.slug && result.slug.trim()) return result.slug.trim();
  if (result.url && result.url.trim()) {
    const trimmed = result.url.trim().replace(/\/+$/, '');
    const segment = trimmed.split('/').filter(Boolean).pop();
    if (segment) return segment;
  }
  return null;
}

export function PasteForm({ languages, expiryOptions, disabled }: PasteFormProps) {
  const router = useRouter();

  const forking = useSearchParams()?.get('fork') === '1';
  const fork = forking ? peekFork() : undefined;
  const [content, setContent] = useState(fork?.content ?? '');
  const [title, setTitle] = useState(fork?.title ?? '');
  useEffect(() => {
    if (forking) clearFork();
  }, [forking]);
  const defaultLanguage = languages.find((lang) => lang.id === 'plaintext')?.id ?? languages[0]?.id ?? '';
  const [language, setLanguage] = useState(fork?.language || defaultLanguage);
  const [expiresIn, setExpiresIn] = useState(preferredExpiry(expiryOptions));
  const [visibility, setVisibility] = useState<Visibility>('unlisted');
  const [password, setPassword] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [burnAfterRead, setBurnAfterRead] = useState(false);
  const [isEncrypted, setIsEncrypted] = useState(false);

  const [wrap, setWrap] = useState(false);
  const [full, setFull] = useState(false);
  const text = useRef<HTMLTextAreaElement>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdURL, setCreatedURL] = useState<string | null>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const isFormDisabled = isSubmitting || disabled;
  const dirty =
    !createdURL &&
    !redirecting &&
    Boolean(
      content ||
      title ||
      password ||
      customSlug ||
      burnAfterRead ||
      isEncrypted ||
      language !== defaultLanguage ||
      visibility !== 'unlisted' ||
      expiresIn !== preferredExpiry(expiryOptions),
    );
  useDraftGuard(dirty);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const lineCount = Math.max(1, content.split('\n').length);
  const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1);

  const handleTextareaScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isFormDisabled) return;
    setError(null);
    setIsSubmitting(true);

    try {
      let finalContent = content;
      let encryptionKey = '';

      if (isEncrypted) {
        encryptionKey = await generateEncryptionKey();
        finalContent = await encryptText(content, encryptionKey);
      }

      const formData = new URLSearchParams();
      formData.append('content', finalContent);
      formData.append('title', title);
      formData.append('language', language);
      formData.append('expires_in', expiresIn);
      formData.append('visibility', visibility);
      if (customSlug.trim()) formData.append('custom_slug', customSlug.trim().toLowerCase());
      if (visibility === 'password_protected') formData.append('password', password);
      if (burnAfterRead) formData.append('burn_after_read', 'true');
      if (isEncrypted) formData.append('is_encrypted', 'true');

      if (!mounted.current) return;
      const result = await createPaste(formData);
      if (!mounted.current) return;
      const slug = resolveSlug(result);
      if (!slug) {
        setError('Failed to create paste. Please try again.');
        setIsSubmitting(false);
        return;
      }

      // Burn-after-read: show URL on this page, never redirect to view
      if (burnAfterRead) {
        const base = typeof window !== 'undefined' ? window.location.origin : '';
        let url = result.url ? `${base}${result.url}` : `${base}/${slug}`;
        if (isEncrypted) {
          url += `#key=${encryptionKey}`;
        }
        setCreatedURL(url);
        setIsSubmitting(false);
        return;
      }

      const redirectPath = isEncrypted ? `/${slug}#key=${encryptionKey}` : `/${slug}`;
      setRedirecting(true);
      router.push(redirectPath);
    } catch (err) {
      setRedirecting(false);
      setError(err instanceof APIError ? err.message : 'An error occurred while creating the paste.');
      setIsSubmitting(false);
    }
  };

  if (createdURL) {
    return (
      <div className="space-y-6">
        <Background compact state="success" />
        <div className="border-2 border-secondary bg-secondary/10 px-4 py-3">
          <p className="text-sm font-mono text-secondary">✓ BURN-AFTER-READ PASTE CREATED</p>
          <p className="text-xs font-mono text-on-surface-variant mt-1">
            Share the link once. The paste deletes after the first visit.
          </p>
        </div>
        <div className="border-2 border-surface-variant bg-surface-container-lowest p-4">
          <label className="text-label-caps text-secondary block mb-2">PASTE_URL</label>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <input
              type="text"
              readOnly
              value={createdURL}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-h-[44px] border-2 border-surface-variant bg-terminal-bg px-3 py-2.5 text-sm font-mono text-secondary"
            />
            <CopyButton content={createdURL} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCreatedURL(null)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 border-2 border-secondary text-secondary px-6 py-2.5 font-mono font-bold uppercase tracking-wider transition-all duration-200 hover:bg-secondary hover:text-on-fill active:translate-y-[2px]"
        >
          {'>'} CREATE ANOTHER
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-draft={dirty}
      data-busy={isSubmitting && !redirecting}
      className={full ? 'dc-full' : ''}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setFull(false);
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
          e.preventDefault();
          setFull(false);
          e.currentTarget.requestSubmit();
        }
      }}
    >
      <div className="dc-heading">
        <input
          type="text"
          name="title"
          aria-label="Paste title"
          value={title}
          placeholder="Untitled paste"
          onChange={(e) => setTitle(e.target.value)}
          disabled={isFormDisabled}
        />
        <div className="dc-action">
          <button className="dc-primary" type="submit" disabled={isFormDisabled}>
            {isSubmitting ? <Busy inline label="Creating" /> : <>Create paste <Icon name="go" /></>}
          </button>
        </div>
      </div>
      <div className="dc-editor">
        <div className="dc-tools">
          <label className="dc-pick">
            <Icon name="code" />
            <span>
              {language === 'plaintext' ? 'Plain text' : languages.find((l) => l.id === language)?.name}
            </span>
            <Icon name="down" />
            <select
              id="language"
              name="language"
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              disabled={isFormDisabled}
            >
              {languages.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.id === 'plaintext' ? 'Plain text' : lang.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" aria-label="Wrap lines" aria-pressed={wrap} onClick={() => setWrap(!wrap)}>
            <Icon name="wrap" />
            <span>Wrap</span>
          </button>
          <button
            type="button"
            aria-label={full ? 'Exit fullscreen' : 'Fullscreen editor'}
            aria-pressed={full}
            onClick={() => {
              setFull(!full);
              text.current?.focus();
            }}
          >
            <Icon name={full ? 'exit' : 'expand'} />
          </button>
        </div>
        <div className="dc-code">
          <div className="dc-gutter" hidden={wrap} ref={gutterRef} aria-hidden="true">
            {lineNumbers.map((n) => (
              <div key={n}>{n}</div>
            ))}
          </div>
          <textarea
            ref={text}
            id="content"
            name="content"
            aria-label="Content"
            required
            value={content}
            wrap={wrap ? 'soft' : 'off'}
            onChange={(e) => setContent(e.target.value)}
            onScroll={handleTextareaScroll}
            placeholder="Paste text or code…"
            spellCheck={false}
            disabled={isFormDisabled}
          />
        </div>
        <div className="dc-status">
          <span>
            {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {content.length}{' '}
            {content.length === 1 ? 'character' : 'characters'}
          </span>
          <span
            aria-hidden="true"
            data-motion={
              error ? 'error' : redirecting ? 'success' : isSubmitting ? 'finalizing' : 'composing'
            }
          />
          <span>{full ? 'Esc to exit · ' : ''}Ctrl / ⌘ + Enter to create</span>
        </div>
      </div>
      <ShareSettings
        expiryOptions={expiryOptions}
        expiresIn={expiresIn}
        setExpiresIn={setExpiresIn}
        choices={VISIBILITY_OPTIONS}
        visibility={visibility}
        setVisibility={setVisibility}
        password={password}
        setPassword={setPassword}
        disabled={isFormDisabled}
      >
        <label>
          Custom link
          <input
            type="text"
            name="custom_slug"
            value={customSlug}
            placeholder="auto-generated"
            onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            disabled={isFormDisabled}
          />
        </label>
        <label>
          <input
            type="checkbox"
            name="burn_after_read"
            checked={burnAfterRead}
            onChange={(e) => setBurnAfterRead(e.target.checked)}
            disabled={isFormDisabled}
          />
          Burn after reading
        </label>
        <label>
          <input
            type="checkbox"
            name="is_encrypted"
            checked={isEncrypted}
            onChange={(e) => setIsEncrypted(e.target.checked)}
            disabled={isFormDisabled}
          />
          End-to-end encryption
        </label>
      </ShareSettings>
      {disabled && <p role="status">Paste creation is temporarily disabled.</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default PasteForm;