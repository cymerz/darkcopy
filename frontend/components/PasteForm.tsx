'use client';
import { useLegacyView } from '@/components/ViewMode';

import { ShareResult } from './event-horizon/ShareResult';

import { Busy } from '@/components/LoadingSkeleton';

import { useRef, useState, useEffect } from 'react';
import { clearFork, peekFork } from './event-horizon/fork';
import { Icon } from './event-horizon/Workspace';
import { preferredExpiry, ShareSettings } from './event-horizon/ShareSettings';
import { useDraftGuard } from './event-horizon/useDraftGuard';
import { useRouter, useSearchParams } from 'next/navigation';
import { createPaste } from '@/lib/api';
import { APIError } from '@/lib/types';
import type { ExpiryOption, Language } from '@/lib/types';
import { generateEncryptionKey, encryptText } from '@/lib/crypto';

const FIELD_CLASS =
  'w-full max-w-full min-h-[44px] border-2 border-surface-variant bg-surface-container-lowest px-3 py-2.5 ' +
  'text-on-surface placeholder-on-surface-variant font-mono text-sm transition-colors ' +
  'focus:border-secondary focus:shadow-[0_0_10px_rgba(76,215,246,0.2)] disabled:cursor-not-allowed disabled:opacity-60';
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
  const legacy = useLegacyView();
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
        let url = `${base}/${slug}`;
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

  if (createdURL)
    return (
      <ShareResult
        url={createdURL}
        onReset={() => {
          setContent('');
          setTitle('');
          setPassword('');
          setCustomSlug('');
          setIsEncrypted(false);
          setBurnAfterRead(false);
          setVisibility('unlisted');
          setExpiresIn(preferredExpiry(expiryOptions));
          setLanguage(defaultLanguage);
          setCreatedURL(null);
        }}
      />
    );

  if (legacy)
    return (
      <form
        data-draft={dirty}
        data-busy={isSubmitting}
        onSubmit={handleSubmit}
        className="space-y-6"
        noValidate
      >
        {disabled && (
          <div className="border-2 border-tertiary bg-surface-container-low px-4 py-3">
            <p className="text-sm font-mono text-tertiary">⚠ PASTE CREATION SUSPENDED: SYSTEM MAINTENANCE</p>
          </div>
        )}

        {/* Content with line numbers — terminal style */}
        <div className="border-2 border-surface-variant bg-surface-container-lowest rounded-lg overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2 bg-surface-container-low border-b-2 border-surface-variant">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-danger-red" />
              <span className="w-2.5 h-2.5 rounded-full bg-tertiary" />
              <span className="w-2.5 h-2.5 rounded-full bg-success-green" />
            </div>
            <span className="text-xs text-on-surface-variant font-mono uppercase tracking-wider ml-2">
              EDITOR
            </span>
            <span className="ml-auto text-xs text-on-surface-variant font-mono">paste_content.txt</span>
          </div>
          <div className="flex">
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="select-none overflow-hidden bg-terminal-bg px-3 py-3 text-right font-mono text-sm leading-6 text-outline border-r-2 border-surface-variant"
            >
              {lineNumbers.map((n) => (
                <div key={n}>{n}</div>
              ))}
            </div>
            <textarea
              id="content"
              name="content"
              aria-label="CONTENT"
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onScroll={handleTextareaScroll}
              placeholder="// PASTE YOUR CODE HERE..."
              spellCheck={false}
              rows={14}
              disabled={isFormDisabled}
              className="min-h-[280px] flex-1 resize-y bg-transparent px-3 py-3 font-mono text-sm leading-6 text-on-surface placeholder-on-surface-variant disabled:cursor-not-allowed"
            />
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 w-full">
          {/* Title */}
          <div className="space-y-2 min-w-0">
            <label htmlFor="title" className="text-label-caps text-secondary">
              PASTE_TITLE
            </label>
            <input
              type="text"
              id="title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="untitled"
              disabled={isFormDisabled}
              className={FIELD_CLASS}
            />
          </div>

          {/* Language */}
          <div className="space-y-2 min-w-0">
            <label htmlFor="language" className="text-label-caps text-secondary">
              LANGUAGE_SPEC
            </label>
            <select
              id="language"
              name="language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              disabled={isFormDisabled}
              className={FIELD_CLASS}
            >
              {languages.map((lang) => (
                <option key={lang.id} value={lang.id} className="bg-background">
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          {/* Custom slug */}
          <div className="space-y-2 min-w-0">
            <label htmlFor="custom_slug" className="text-label-caps text-secondary">
              CUSTOM_SLUG
            </label>
            <div className="flex items-stretch border-2 border-surface-variant bg-surface-container-lowest transition-colors focus-within:border-secondary focus-within:shadow-[0_0_10px_rgba(76,215,246,0.2)]">
              <span className="shrink-0 select-none border-r-2 border-surface-variant bg-terminal-bg px-3 py-2.5 text-sm text-outline font-mono">
                /
              </span>
              <input
                type="text"
                id="custom_slug"
                name="custom_slug"
                value={customSlug}
                onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                placeholder="custom-slug"
                disabled={isFormDisabled}
                className="min-h-[44px] min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-on-surface placeholder-on-surface-variant font-mono disabled:cursor-not-allowed"
              />
            </div>
            <p className="text-xs text-outline font-mono">
              Only lowercase letters, numbers, hyphens. Leave empty for auto-slug.
            </p>
          </div>

          {/* Expiry */}
          <div className="space-y-2 min-w-0">
            <label htmlFor="expires_in" className="text-label-caps text-secondary">
              EXPIRED_IN
            </label>
            <select
              id="expires_in"
              name="expires_in"
              value={expiresIn}
              onChange={(e) => setExpiresIn(e.target.value)}
              disabled={isFormDisabled}
              className={FIELD_CLASS}
            >
              {expiryOptions.map((option) => (
                <option key={option.label} value={String(option.duration)} className="bg-background">
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Visibility */}
        <fieldset className="space-y-2">
          <legend className="text-label-caps text-secondary">VISIBILITY</legend>
          <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:gap-3">
            {VISIBILITY_OPTIONS.map((option) => (
              <label
                key={option.value}
                className="flex min-h-[44px] cursor-pointer items-center gap-3 border-2 border-surface-variant bg-surface-container-lowest px-4 py-2.5 text-sm text-on-surface font-mono transition-colors hover:border-secondary has-[:checked]:border-secondary has-[:checked]:bg-secondary/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <input
                  type="radio"
                  name="visibility"
                  value={option.value}
                  checked={visibility === option.value}
                  onChange={() => setVisibility(option.value)}
                  disabled={isFormDisabled}
                  className="appearance-none w-4 h-4 border-2 border-surface-variant rounded-full checked:border-secondary checked:shadow-[inset_0_0_0_4px_#4cd7f6] transition-all"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        {/* Options */}
        <div className="space-y-2">
          <span className="text-label-caps text-secondary block">OPTIONS</span>
          <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:gap-3">
            <label className="flex flex-1 min-h-[44px] cursor-pointer items-center gap-3 border-2 border-surface-variant bg-surface-container-lowest px-4 py-2.5 text-sm font-mono text-on-surface transition-colors hover:border-secondary has-[:checked]:border-secondary has-[:checked]:bg-secondary/10">
              <input
                type="checkbox"
                name="burn_after_read"
                checked={burnAfterRead}
                onChange={(e) => setBurnAfterRead(e.target.checked)}
                disabled={isFormDisabled}
                className="appearance-none w-4 h-4 border-2 border-surface-variant rounded-sm checked:border-secondary checked:shadow-[inset_0_0_0_2px_#4cd7f6] checked:bg-secondary transition-all"
              />
              BURN AFTER READING
            </label>
            <label className="flex flex-1 min-h-[44px] cursor-pointer items-center gap-3 border-2 border-surface-variant bg-surface-container-lowest px-4 py-2.5 text-sm font-mono text-on-surface transition-colors hover:border-secondary has-[:checked]:border-secondary has-[:checked]:bg-secondary/10">
              <input
                type="checkbox"
                name="is_encrypted"
                checked={isEncrypted}
                onChange={(e) => setIsEncrypted(e.target.checked)}
                disabled={isFormDisabled}
                className="appearance-none w-4 h-4 border-2 border-surface-variant rounded-sm checked:border-secondary checked:shadow-[inset_0_0_0_2px_#4cd7f6] checked:bg-secondary transition-all"
              />
              ENCRYPT PASTE (E2EE)
            </label>
          </div>
        </div>

        {/* Conditional password */}
        {visibility === 'password_protected' && (
          <div className="space-y-2">
            <label htmlFor="password" className="text-label-caps text-secondary">
              PASSWORD
            </label>
            <input
              type="password"
              id="password"
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="********"
              autoComplete="new-password"
              disabled={isFormDisabled}
              className={FIELD_CLASS}
            />
          </div>
        )}

        {/* Error */}
        {error && (
          <div role="alert" className="border-2 border-danger-red bg-error-container/20 px-4 py-3">
            <p className="text-sm font-mono text-error">⚠ ERROR: {error}</p>
          </div>
        )}

        {/* Submit */}
        <div>
          <button
            type="submit"
            disabled={isFormDisabled}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 border-2 border-secondary text-secondary px-8 py-3 font-mono font-bold uppercase tracking-wider transition-all duration-200 hover:bg-secondary hover:text-on-fill hover:shadow-[0_0_20px_rgba(76,215,246,0.4)] active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && (
              <svg
                className="h-4 w-4 animate-spin"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
            )}
            {isSubmitting ? 'INITIALIZING...' : '> CREATE PASTE'}
          </button>
        </div>
      </form>
    );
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
            {isSubmitting ? (
              <Busy inline label="Creating" />
            ) : (
              <>
                Create paste <Icon name="go" />
              </>
            )}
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
