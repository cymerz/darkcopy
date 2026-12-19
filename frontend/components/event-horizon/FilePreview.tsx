'use client';
import { useState } from 'react';
import { Icon } from './Workspace';

export function FilePreview({
  kind,
  src,
  name,
}: {
  kind: 'image' | 'audio' | 'video' | null;
  src: string;
  name: string;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const fail = () => setFailed(true);
  if (!kind || failed || !open)
    return (
      <div className="dv-media">
        <div className="dv-symbol">
          <Icon name="file" />
        </div>
        {failed ? (
          <p role="alert">Preview unavailable. You can still download the file.</p>
        ) : kind ? (
          <button className="dv-action" onClick={() => setOpen(true)}>
            Preview {kind}
          </button>
        ) : (
          <p>No preview for this file type</p>
        )}
      </div>
    );
  return (
    <div className="dv-media">
      {kind === 'image' ? (
        // Keep private media on the original download endpoint, outside the image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} onError={fail} />
      ) : kind === 'audio' ? (
        <audio src={src} controls onError={fail} />
      ) : (
        <video src={src} controls playsInline onError={fail} />
      )}
      <button className="dv-action" onClick={() => setOpen(false)}>
        Close preview
      </button>
    </div>
  );
}
