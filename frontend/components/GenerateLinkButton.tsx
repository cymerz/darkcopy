'use client';
import { CopyButton } from './CopyButton';

export function GenerateLinkButton({ slug, direct = true }: { slug: string; direct?: boolean }) {
  const path = `/f/${encodeURIComponent(slug)}`;
  return (
    <CopyButton
      action={direct ? 'Copy direct link' : 'Copy link'}
      content={() => window.location.origin + (direct ? `/api${path}/direct` : path)}
    />
  );
}
export default GenerateLinkButton;
