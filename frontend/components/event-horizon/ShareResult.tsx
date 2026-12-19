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
