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
  let remainingSeconds: number | null = null;
  if (expiresAtHeader) {
    const expiresAt = new Date(expiresAtHeader);
    const secs = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
    remainingSeconds = Number.isFinite(secs) ? secs : null;
  }
  return {
    filename,
    mimeType,
    sizeBytes,
    downloads,
    md5,
    sha256,
    remainingSeconds,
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

function FileInfo({ slug, metadata }: { slug: string; metadata: FileMetadata }) {
  const { filename, mimeType, sizeBytes, downloads } = metadata;
  const downloadHref = `/api/f/${slug}/direct`;
  const previewHref = `/api/f/${slug}/direct?preview=true`;
  const category = getFileTypeCategory(filename, mimeType);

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
        <FileInfo slug={slug} metadata={metadata} />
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
