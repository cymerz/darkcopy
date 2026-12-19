import { Expiry } from '@/components/event-horizon/Expiry';
import { notFound, redirect } from 'next/navigation';

import { getPaste } from '@/lib/api';
import { APIError, type PasteViewResponse } from '@/lib/types';
import { PasteViewer } from '@/components/PasteViewer';
export const metadata = { title: 'View Paste' };

// Paste content is dynamic (per-slug, may expire), and the API client fetches
// with `cache: 'no-store'`. Render on-demand on every request so visitors always
// see the current state of the paste rather than a cached snapshot.
export const dynamic = 'force-dynamic';


/**
 * Paste view page (Server Component, Next.js 16 async params).
 *
 * Fetches a paste by slug via {@link getPaste} (Req 3.1) and renders it through
 * {@link PasteViewer}. Error handling maps backend HTTP statuses to the right
 * UX per the requirements:
 *
 * - 404 → `notFound()` renders the "Not Found" page (Req 3.8).
 * - 410 → renders the inline expired view (Req 3.9).
 * - 401 → `redirect()` to the password gate `/${slug}/unlock` (Req 3.10). The
 *   API client throws {@link APIError} on non-2xx (discarding the body), so the
 *   401 status alone is treated as the `password_required` signal here.
 * - anything else → re-thrown to the nearest `app/error.tsx` boundary.
 *
 * The fetch is the only thing wrapped in try/catch. `notFound()`/`redirect()`
 * are invoked inside the catch (not the try) so the NEXT_* control-flow errors
 * they throw propagate normally instead of being swallowed; the catch only
 * handles {@link APIError} and re-throws everything else.
 */
export default async function PasteViewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  // Next.js 16: dynamic route params are async and must be awaited.
  const { slug } = await params;

  let paste: PasteViewResponse;
  try {
    paste = await getPaste(slug, true);
  } catch (error) {
    if (error instanceof APIError) {
      if (error.status === 404) notFound();
      if (error.status === 410) return <Expiry kind="Paste" seconds={0} />;
      // 401 indicates a password-protected paste (Req 3.10). apiFetch discards
      // the response body, so the status is the signal to gate via /unlock.
      if (error.status === 401) redirect(`/${slug}/unlock`);
    }
    // Non-API errors (network failures) and unexpected statuses (e.g. 500)
    // surface to the error boundary.
    throw error;
  }

  // Keep expired content out of the serialized client component props, too.
  if ((paste.remaining_seconds != null && paste.remaining_seconds <= 0) ||
      (paste.expires_at && Date.parse(paste.expires_at) <= Date.now())) {
    return <Expiry kind="Paste" seconds={0} />;
  }
  return <PasteViewer paste={paste} />;
}
