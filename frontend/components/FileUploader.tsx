'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from './event-horizon/Workspace';
import { preferredExpiry, ShareSettings } from './event-horizon/ShareSettings';
import { useDraftGuard } from './event-horizon/useDraftGuard';
import { formatFileSize } from '@/lib/utils';
import type { ExpiryOption, UploadResponse } from '@/lib/types';
import { CopyButton } from '@/components/CopyButton';
import { Background } from './event-horizon/Background';
import { presignUpload, registerUploadedFile } from '@/lib/api';

interface FileUploaderProps {
  expiryOptions: ExpiryOption[];
  visibilities: string[];
  maxFileSize?: number;
  disabled?: boolean;
  useDirectUpload?: boolean;
}

type UploadStatus = 'idle' | 'uploading' | 'success' | 'error';

const VISIBILITY_LABELS: Record<string, string> = {
  public: 'PUBLIC',
  unlisted: 'UNLISTED',
  password_protected: 'PROTECTED',
};

export function visibilityLabel(value: string): string {
  return VISIBILITY_LABELS[value] ?? value.toUpperCase();
}

export function FileUploader({
  expiryOptions,
  visibilities,
  maxFileSize = 100 * 1024 * 1024,
  disabled,
  useDirectUpload,
}: FileUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [expiresIn, setExpiresIn] = useState(preferredExpiry(expiryOptions));
  const initialVisibility = visibilities.includes('unlisted') ? 'unlisted' : (visibilities[0] ?? '');
  const [visibility, setVisibility] = useState(initialVisibility);
  const preview = useRef<HTMLImageElement>(null);
  const showImage =
    !!file && file.size <= Math.min(maxFileSize, 12000000) && /^image\/(jpeg|png|webp|gif)$/.test(file.type);
  const [password, setPassword] = useState('');

  const [status, setStatus] = useState<UploadStatus>('idle');
  const [progress, setProgress] = useState<number>();
  const [uploadSpeed, setUploadSpeed] = useState<string>('');
  const [eta, setEta] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [uploadUrl, setUploadUrl] = useState<string>('');
  const [uploadedMd5, setUploadedMd5] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const uploadStartRef = useRef<number>(0);

  useEffect(() => {
    const image = preview.current;
    if (!image || !file || !showImage || status === 'success') return;
    const url = URL.createObjectURL(file);
    image.hidden = false;
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, showImage, status]);
  const isUploading = status === 'uploading';
  const isFormDisabled = isUploading || disabled;

  const dirty =
    status !== 'success' &&
    Boolean(
      file || password || visibility !== initialVisibility || expiresIn !== preferredExpiry(expiryOptions),
    );
  useDraftGuard(dirty);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      xhrRef.current?.abort();
    };
  }, []);

  const selectFile = (selected: File) => {
    setFile(selected);
    setStatus('idle');
    setProgress(0);
    setUploadSpeed('');
    setEta('');
    setUploadUrl('');
    setError(selected.size > maxFileSize ? `Size exceeds max ${formatFileSize(maxFileSize)}` : null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isFormDisabled) setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setIsDragging(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (isFormDisabled) return;
    const dropped = e.dataTransfer.files;
    if (dropped && dropped.length > 0) selectFile(dropped[0]);
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files;
    if (!isFormDisabled && picked && picked.length > 0) selectFile(picked[0]);
  };
  const openFileDialog = () => {
    if (!isFormDisabled) fileInputRef.current?.click();
  };

  const handleUpload = () => {
    if (!file || isFormDisabled || file.size > maxFileSize || !visibility) return;
    if (visibility === 'password_protected' && !password) {
      setError('Enter a password to upload.');
      return;
    }
    setStatus('uploading');
    setProgress(undefined);
    setUploadSpeed('');
    setEta('');
    setError(null);
    setUploadUrl('');
    setUploadedMd5('');
    uploadStartRef.current = Date.now();

    const onProgress = (e: ProgressEvent) => {
      if (e.lengthComputable && e.total > 0) {
        setProgress(Math.min(100, Math.floor((e.loaded / e.total) * 100)));

        const duration = (Date.now() - uploadStartRef.current) / 1000;
        if (duration > 0.1 && e.loaded > 0) {
          const bps = e.loaded / duration;
          setUploadSpeed(formatFileSize(bps) + '/s');

          const remainingBytes = e.total - e.loaded;
          const etaSecs = remainingBytes / bps;
          if (etaSecs > 3600) {
            setEta('> 1h remaining');
          } else if (etaSecs > 60) {
            const mins = Math.floor(etaSecs / 60);
            const secs = Math.round(etaSecs % 60);
            setEta(`${mins}m ${secs}s remaining`);
          } else {
            setEta(`${Math.round(etaSecs)}s remaining`);
          }
        }
      }
    };
    const onError = (msg: string) => {
      setError(msg);
      setStatus('error');
    };
    const onSuccess = (raw: string) => {
      if (!active.current) return;
      try {
        const url = new URL(raw, window.location.origin);
        if (!/^https?:$/.test(url.protocol) || !/^\/f\/[^/]+$/.test(url.pathname)) {
          return onError('Invalid file link.');
        }
        setUploadUrl(url.href);
        setStatus('success');
      } catch {
        onError('Invalid file link.');
      }
    };
    const onAbort = () => {
      xhrRef.current = null;
      if (active.current) setStatus('idle');
    };

    if (useDirectUpload) {
      presignUpload({
        filename: file.name,
        size_bytes: file.size,
        mime_type: file.type || 'application/octet-stream',
        visibility,
        password: visibility === 'password_protected' ? password : '',
        expires_in: expiresIn,
      })
        .then((presignData) => {
          if (!active.current) return;
          const xhr = new XMLHttpRequest();
          xhrRef.current = xhr;
          xhr.onabort = onAbort;
          xhr.upload.onprogress = onProgress;
          xhr.onload = () => {
            xhrRef.current = null;
            if (xhr.status === 200 || xhr.status === 201 || xhr.status === 204) {
              const etag = xhr.getResponseHeader('ETag');
              const md5Hash = etag ? etag.replace(/['"]/g, '').toLowerCase() : '';
              if (md5Hash) setUploadedMd5(md5Hash);

              setProgress(100);
              registerUploadedFile({
                slug: presignData.slug,
                filename: file.name,
                size_bytes: file.size,
                mime_type: file.type || 'application/octet-stream',
                storage_key: presignData.storage_key,
                visibility,
                password: visibility === 'password_protected' ? password : '',
                expires_in: expiresIn,
                md5_hash: md5Hash,
              })
                .then((result) => {
                  onSuccess(result.url);
                })
                .catch((err) => onError(err.message || 'Registration failed.'));
            } else onError('Failed to upload file to storage.');
          };
          xhr.onerror = () => {
            xhrRef.current = null;
            onError('Network error during upload.');
          };
          xhr.open('PUT', presignData.upload_url);
          xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
          xhr.send(file);
        })
        .catch((err) => {
          xhrRef.current = null;
          onError(err.message || 'Presign failed.');
        });
    } else {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('visibility', visibility);
      formData.append('expires_in', expiresIn);
      if (visibility === 'password_protected') formData.append('password', password);

      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;
      xhr.onabort = onAbort;
      xhr.upload.onprogress = onProgress;
      xhr.onload = () => {
        xhrRef.current = null;
        if (xhr.status === 201) {
          try {
            const result: UploadResponse = JSON.parse(xhr.responseText);
            if (result.md5_hash) setUploadedMd5(result.md5_hash);
            onSuccess(result.url);
          } catch {
            onError('Invalid server response.');
          }
          return;
        }
        if (xhr.status === 413) {
          onError(`Size exceeds max ${formatFileSize(maxFileSize)}`);
          return;
        }
        let msg = 'Upload failed. Try again.';
        try {
          const p = JSON.parse(xhr.responseText);
          if (p?.error) msg = p.error;
        } catch {}
        onError(msg);
      };
      xhr.onerror = () => {
        xhrRef.current = null;
        onError('Network error during upload.');
      };
      xhr.open('POST', '/api/upload');
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.send(formData);
    }
  };

  const resetForAnother = () => {
    setFile(null);
    setStatus('idle');
    setProgress(0);
    setError(null);
    setUploadUrl('');
    setUploadedMd5('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (status === 'success') {
    return (
      <div className="space-y-6">
        <Background compact state="success" />
        <div className="border-2 border-secondary bg-secondary/10 px-4 py-3">
          <p className="text-sm font-mono text-secondary">✓ FILE UPLOADED SUCCESSFULLY</p>
        </div>
        <div className="border-2 border-surface-variant bg-surface-container-lowest p-4 md:p-6">
          <label htmlFor="upload-url" className="text-label-caps text-secondary block mb-2">
            FILE_URL
          </label>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <input
              id="upload-url"
              type="text"
              readOnly
              value={uploadUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-h-[44px] border-2 border-surface-variant bg-terminal-bg px-3 py-2.5 text-sm font-mono text-secondary"
            />
            <CopyButton content={uploadUrl} />
          </div>
          <a
            href={uploadUrl}
            className="inline-flex min-h-[44px] items-center text-sm font-mono text-secondary underline-offset-2 hover:underline mt-2"
          >
            {'>'} OPEN FILE
          </a>
          {uploadedMd5 && (
            <div className="mt-4 border-t border-surface-variant pt-4">
              <span className="text-label-caps text-secondary block mb-1">FILE_MD5</span>
              <p className="text-xs font-mono text-on-surface break-all">{uploadedMd5}</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={resetForAnother}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 border-2 border-secondary text-secondary px-6 py-2.5 font-mono font-bold uppercase tracking-wider transition-all duration-200 hover:bg-secondary hover:text-on-fill active:translate-y-[2px]"
        >
          {'>'} UPLOAD ANOTHER
        </button>
      </div>
    );
  }

  const motion = isUploading
    ? progress === 100
      ? 'finalizing'
      : 'uploading'
    : isDragging
      ? 'dragging'
      : error
        ? 'error'
        : 'idle';
  return (
    <div data-draft={dirty} data-busy={isUploading}>
      <div className="dc-heading">
        <h2>Share a file</h2>
        {file && (
          <div className="dc-action">
            <button
              type="button"
              className="dc-primary"
              onClick={handleUpload}
              disabled={isFormDisabled || !visibility || file.size > maxFileSize}
            >
              {isUploading ? (progress === 100 ? 'Finalizing...' : 'Uploading...') : 'Upload file'}
              <Icon name="go" />
            </button>
          </div>
        )}
      </div>
      <div
        className="dc-drop"
        data-motion={motion}
        data-progress={isUploading && progress != null ? progress / 100 : undefined}
        aria-label="Upload zone: drag file or use Browse files"
        role="group"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Blob previews stay local and must not use the Next image optimizer. */}
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={preview}
            alt="Selected image preview"
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
        ) : (
          <div className="dc-orbit" aria-hidden="true">
            <Icon name="up" />
            <b />
            <b />
            <b />
          </div>
        )}
        <strong>{isDragging ? 'Release file here' : file ? file.name : 'Drop a file here'}</strong>
        <span>
          {file
            ? formatFileSize(file.size) + (file.type ? ' · ' + file.type : '')
            : `One file, up to ${formatFileSize(maxFileSize)}`}
        </span>
        <input ref={fileInputRef} type="file" onChange={handleFileChange} hidden disabled={isFormDisabled} />
        <div className="dc-actions">
          <button
            className={file ? 'dc-more' : 'dc-primary'}
            type="button"
            onClick={openFileDialog}
            disabled={isFormDisabled}
          >
            {file ? 'Change file' : 'Browse files'}
          </button>
          {file && (
            <button type="button" onClick={resetForAnother} disabled={isFormDisabled}>
              Remove file
            </button>
          )}
        </div>
      </div>
      <ShareSettings
        expiryOptions={expiryOptions}
        expiresIn={expiresIn}
        setExpiresIn={setExpiresIn}
        choices={visibilities.map((value) => ({ value, label: visibilityLabel(value) }))}
        visibility={visibility}
        setVisibility={setVisibility}
        password={password}
        setPassword={setPassword}
        disabled={isFormDisabled}
      />
      {(disabled || !visibility) && <p role="status">Uploads are temporarily disabled.</p>}
      {/* Progress */}
      {isUploading && (
        <div className="space-y-2" aria-live="polite">
          <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant flex-wrap gap-2">
            <span className="uppercase">{progress === 100 ? 'FINALIZING...' : 'UPLOADING...'}</span>
            <div className="flex items-center gap-3">
              {uploadSpeed && <span className="text-secondary">{uploadSpeed}</span>}
              {eta && <span className="text-on-surface-variant">{eta}</span>}
              {progress != null && <span className="font-bold text-secondary">{progress}%</span>}
            </div>
          </div>
          <div
            className="h-3 w-full overflow-hidden border-2 border-surface-variant bg-terminal-bg"
            role="progressbar"
            aria-label="Upload progress"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-secondary transition-[width] duration-150 ease-out"
              style={{ width: progress == null ? '30%' : `${progress}%` }}
            />
          </div>
        </div>
      )}

      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export default FileUploader;
