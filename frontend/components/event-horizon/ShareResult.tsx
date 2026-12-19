'use client';
import { useLegacyView } from '@/components/ViewMode';
import { CopyButton } from '../CopyButton';
import { Icon } from './Workspace';

interface Props {
  url: string;
  fileName?: string;
  checksum?: string;
  onReset: () => void;
}

export function ShareResult({ url, fileName, checksum, onReset }: Props) {
  const file = fileName !== undefined;
  if (useLegacyView())
    return (
      <section className="space-y-6">
        <div className="border-2 border-secondary bg-secondary/10 p-4">
          <h2 role="status" className="text-secondary">
            {file ? 'FILE UPLOADED SUCCESSFULLY' : 'BURN-AFTER-READ PASTE CREATED'}
          </h2>
          <p className="text-sm break-all">
            {file ? fileName : 'Send this link to the recipient. Revealing the paste consumes its only view.'}
          </p>
        </div>
        <div className="border-2 border-surface-variant bg-surface-container-lowest p-4 space-y-3">
          <label className="block text-secondary" htmlFor="share-url">
            {file ? 'FILE_URL' : 'PASTE_URL'}
          </label>
          <div className="flex flex-wrap gap-3">
            <input
              id="share-url"
              readOnly
              className="min-w-0 w-full flex-1 bg-terminal-bg border-2 p-2"
              value={url}
              onFocus={(e) => e.currentTarget.select()}
            />
            <CopyButton content={url} />
          </div>
          {checksum && <code className="block break-all">MD5: {checksum}</code>}
        </div>
        <div className="flex gap-4 flex-wrap text-secondary">
          {file && (
            <a href={url} className="border-2 p-3">
              OPEN FILE
            </a>
          )}
          <button className="border-2 p-3" onClick={onReset}>
            {file ? 'UPLOAD ANOTHER' : 'CREATE ANOTHER'}
          </button>
        </div>
      </section>
    );
  return (
    <article className="dv-card dv-result" data-motion="success">
      <div className="dv-symbol" aria-hidden="true">
        <Icon name="check" />
      </div>
      <h2 role="heading" aria-live="polite">
        {file ? 'File ready to share' : 'One-time link ready'}
      </h2>
      <p>
        {file ? fileName : 'Copy the link and send it to the recipient. Revealing this paste consumes it.'}
      </p>
      <div className="dv-url">
        <input
          readOnly
          aria-label={file ? 'File link' : 'Paste link'}
          value={url}
          onFocus={(e) => e.currentTarget.select()}
        />
        <CopyButton content={url} action="Copy link" />
      </div>
      {checksum && (
        <details>
          <summary>MD5 checksum</summary>
          <code>{checksum}</code>
        </details>
      )}
      <div className="dv-actions">
        {file && (
          <a className="dv-action" href={url}>
            Open file <Icon name="go" />
          </a>
        )}
        <button type="button" className="dv-action" onClick={onReset}>
          {file ? 'Upload another' : 'Create another'}
        </button>
      </div>
    </article>
  );
}
