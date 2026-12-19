import { isLegacyView } from '@/lib/currentView';
import { Workspace, Icon } from '@/components/event-horizon/Workspace';
import { FilePreview } from '@/components/event-horizon/FilePreview';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { getFile } from '@/lib/api';
import { APIError } from '@/lib/types';
import { formatFileSize } from '@/lib/utils';
import { ReportButton } from '@/components/ReportButton';
import { GenerateLinkButton } from '@/components/GenerateLinkButton';
import { CountdownTimer } from '@/components/CountdownTimer';
import { Expiry } from '@/components/event-horizon/Expiry';
export const metadata = { title: 'View File' };

export const dynamic = 'force-dynamic';

interface FileMetadata {
  filename: string;
  mimeType: string | null;
  sizeBytes: number | null;
  downloads: number;
  md5: string | null;
  sha256: string | null;
  expiresAt: string | null;
  remainingSeconds: number | null;
}

function parseContentDispositionFilename(header: string | null): string | null {
  if (!header) return null;
  const extended = header.match(/filename\*\s*=\s*[^']*''([^;]+)/i);
  if (extended?.[1]) {
    try {
      return decodeURIComponent(extended[1].trim());
    } catch {}
  }
  const quoted = header.match(/filename\s*=\s*"([^"]*)"/i);
  if (quoted?.[1]) return quoted[1];
  const bare = header.match(/filename\s*=\s*([^;]+)/i);
  if (bare?.[1]) return bare[1].trim();
  return null;
}

function secondsUntil(expiresAt: string | null): number | null {
  if (!expiresAt) return null;
  const deadline = Date.parse(expiresAt);
  return Number.isFinite(deadline) ? Math.max(0, Math.floor((deadline - Date.now()) / 1000)) : null;
}

function readFileMetadata(response: Response, slug: string): FileMetadata {
  const filename = parseContentDispositionFilename(response.headers.get('content-disposition')) ?? slug;
  const mimeType = response.headers.get('content-type');
  const contentLength = response.headers.get('content-length');
  const parsedSize = contentLength ? Number.parseInt(contentLength, 10) : NaN;
  const sizeBytes = Number.isFinite(parsedSize) ? parsedSize : null;
  const downloadsHeader = response.headers.get('x-downloads-count');
  const downloads = downloadsHeader ? Number.parseInt(downloadsHeader, 10) : 0;
  const md5 = response.headers.get('x-file-md5');
  const sha256 = response.headers.get('x-file-sha256');
  const expiresAtHeader = response.headers.get('x-file-expires-at');

  return {
    filename,
    mimeType,
    sizeBytes,
    downloads,
    md5,
    sha256,
    remainingSeconds: secondsUntil(expiresAtHeader),
    expiresAt: expiresAtHeader,
  };
}

function discardBody(response: Response): void {
  void response.body?.cancel().catch(() => {});
}

function getFileTypeCategory(filename: string, mimeType: string | null): 'image' | 'video' | 'audio' | null {
  const mime = mimeType?.toLowerCase() || '';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const imageExts = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico'];
  const videoExts = ['mp4', 'webm', 'ogg', 'mov', 'mkv', 'avi', 'wmv'];
  const audioExts = ['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a'];
  if (imageExts.includes(ext)) return 'image';
  if (videoExts.includes(ext)) return 'video';
  if (audioExts.includes(ext)) return 'audio';
  return null;
}

function FileInfo({ slug, metadata, legacy }: { slug: string; metadata: FileMetadata; legacy: boolean }) {
  const { filename, mimeType, sizeBytes, downloads } = metadata;
  const downloadHref = `/api/f/${slug}/direct`;
  const previewHref = `/api/f/${slug}/direct?preview=true`;
  const category = getFileTypeCategory(filename, mimeType);

  if (legacy) {
    const remainingSeconds = metadata.remainingSeconds ?? secondsUntil(metadata.expiresAt);
    return (
      <article className="space-y-6">
        {/* Terminal-style header */}
        <div className="border-2 border-secondary bg-secondary/5 px-4 py-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-success-green animate-terminal-blink" />
              </div>
              <h1 className="font-mono text-sm text-secondary uppercase tracking-wider break-all">
                {'>'} FILE_INSPECTOR.SYS: {filename}
              </h1>
            </div>
            <span className="text-label-caps text-outline">STATUS: READY</span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Main preview area — 8 cols */}
          <div className="lg:col-span-8 space-y-4">
            <FilePreview kind={category} src={previewHref} name={filename} />
            {/* Info cards inline for small screens */}
            <div className="grid grid-cols-2 gap-3">
              <div className="border-2 border-surface-variant bg-surface-container-lowest p-3">
                <p className="text-label-caps text-outline">SIZE</p>
                <p className="text-sm font-mono text-on-surface mt-1">
                  {sizeBytes != null ? formatFileSize(sizeBytes) : 'N/A'}
                </p>
              </div>
              <div className="border-2 border-surface-variant bg-surface-container-lowest p-3">
                <p className="text-label-caps text-outline">TYPE</p>
                <p className="text-sm font-mono text-on-surface mt-1">
                  {mimeType ? mimeType.split('/')[1]?.toUpperCase() || mimeType : 'N/A'}
                </p>
              </div>
              <div className="border-2 border-surface-variant bg-surface-container-lowest p-3">
                <p className="text-label-caps text-outline">DOWNLOADS</p>
                <p className="text-sm font-mono text-on-surface mt-1">{downloads}</p>
              </div>
              <div className="border-2 border-surface-variant bg-surface-container-lowest p-3">
                <p className="text-label-caps text-outline">STATUS</p>
                <p className="text-sm font-mono text-secondary mt-1">RENDER_SUCCESS</p>
              </div>
            </div>

            {/* Integrity hashes */}
            <div className="border-2 border-surface-variant bg-surface-container-lowest p-3">
              <p className="text-label-caps text-outline mb-1">INTEGRITY_CHECK</p>
              <p className="text-xs font-mono text-on-surface-variant break-all">
                MD5: <span className="text-outline">{metadata.md5 || 'N/A'}</span>
              </p>
              <p className="text-xs font-mono text-on-surface-variant break-all">
                SHA256: <span className="text-outline">{metadata.sha256 || 'N/A'}</span>
              </p>
            </div>
          </div>

          {/* Operations sidebar — 4 cols */}
          <div className="lg:col-span-4 space-y-4">
            <div className="border-2 border-surface-variant bg-surface-container-lowest">
              <div className="px-4 py-2 bg-surface-container-low border-b-2 border-surface-variant">
                <span className="text-label-caps text-secondary">OPERATIONS</span>
              </div>
              <div className="p-4 space-y-3">
                <a
                  href={downloadHref}
                  download={filename}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 border-2 border-secondary text-secondary font-mono font-bold text-sm uppercase tracking-wider transition-all duration-200 hover:bg-secondary hover:text-on-fill hover:shadow-[0_0_20px_rgba(76,215,246,0.4)] active:translate-y-[2px]"
                >
                  {'>'} DOWNLOAD FILE
                </a>
                <GenerateLinkButton slug={slug} />
                <Link
                  href={`/qr?path=${encodeURIComponent(`/f/${slug}`)}`}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 border-2 border-surface-variant text-on-surface-variant font-mono text-sm uppercase tracking-wider transition-all hover:border-secondary hover:text-secondary active:translate-y-[2px]"
                >
                  [ GENERATE QR CODE ]
                </Link>
              </div>
            </div>

            {/* Time Remaining Badge */}
            <div className="border-2 border-surface-variant bg-surface-container-lowest p-4">
              <p className="text-label-caps text-outline mb-2">TIME_REMAINING</p>
              {remainingSeconds != null ? (
                <div className="flex">
                  <CountdownTimer remainingSeconds={remainingSeconds} />
                </div>
              ) : (
                <p className="text-xs font-mono text-success-green">TTL: NEVER</p>
              )}
            </div>

            {/* Report */}
            <div className="flex justify-center">
              <ReportButton resourceType="file" slug={slug} />
            </div>
          </div>
        </div>
      </article>
    );
  }
  return (
    <Workspace viewer>
      <article className="dv-view dv-file">
        <div className="dv-head">
          <div>
            <h1>{filename}</h1>
            <div className="dv-meta">
              <span>{sizeBytes == null ? 'Size unavailable' : formatFileSize(sizeBytes)}</span>
              <span>{mimeType || 'Unknown type'}</span>
              <span>
                {downloads} {downloads === 1 ? 'download' : 'downloads'}
              </span>
              {metadata.remainingSeconds != null && (
                <CountdownTimer remainingSeconds={metadata.remainingSeconds} />
              )}
            </div>
          </div>
          <div className="dv-actions">
            <GenerateLinkButton slug={slug} direct={false} />
            <a className="dc-primary" href={downloadHref} download={filename}>
              <Icon name="download" />
              Download file
            </a>
          </div>
        </div>
        <FilePreview kind={category} src={previewHref} name={filename} />
        <div className="dv-actions dv-bottom">
          <GenerateLinkButton slug={slug} />
          <Link href={`/qr?path=${encodeURIComponent(`/f/${slug}`)}`}>QR code</Link>
          <ReportButton resourceType="file" slug={slug} />
        </div>
        {(metadata.md5 || metadata.sha256) && (
          <details>
            <summary>File checksums</summary>
            {metadata.sha256 && (
              <p>
                SHA-256 <code>{metadata.sha256}</code>
              </p>
            )}
            {metadata.md5 && (
              <p>
                MD5 <code>{metadata.md5}</code>
              </p>
            )}
          </details>
        )}
      </article>
    </Workspace>
  );
}

export default async function FileViewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  let response: Response;
  try {
    response = await getFile(slug);
  } catch (error) {
    console.error(`Failed to load file "${slug}":`, error);
    throw error;
  }

  if (response.status === 404) {
    discardBody(response);
    notFound();
  }
  if (response.status === 410) {
    discardBody(response);
    return <Expiry kind="File" seconds={0} />;
  }
  if (response.status === 401) {
    await response.json().catch(() => null);
    redirect(`/f/${slug}/unlock`);
  }
  if (response.status === 200) {
    const metadata = readFileMetadata(response, slug);
    discardBody(response);
    if (metadata.remainingSeconds != null && metadata.remainingSeconds <= 0) {
      return <Expiry kind="File" seconds={0} />;
    }
    return (
      <Expiry key={slug} kind="File" seconds={metadata.remainingSeconds} expiresAt={metadata.expiresAt}>
        <FileInfo legacy={await isLegacyView()} slug={slug} metadata={metadata} />
      </Expiry>
    );
  }

  const errorBody = await response.json().catch(() => null);
  throw new APIError(
    errorBody?.error ?? `Failed to load file (HTTP ${response.status})`,
    errorBody?.code ?? 'UNKNOWN',
    response.status,
  );
}
