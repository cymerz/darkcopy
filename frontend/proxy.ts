import { NextRequest, NextResponse } from 'next/server';
import { VIEW_COOKIE } from '@/lib/view';

// Only an explicit page visit should change the preference, never speculation or API calls.
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const values = searchParams.getAll('view');
  const mode = values[0];
  const { headers } = request;
  const accept = headers.get('accept');
  if (
    request.method !== 'GET' ||
    values.length !== 1 ||
    (mode !== 'legacy' && mode !== 'modern') ||
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    pathname.includes('\\') ||
    /^\/(?:api|_next)(?:\/|$)/.test(pathname) ||
    (headers.has('sec-fetch-dest') && headers.get('sec-fetch-dest') !== 'document') ||
    (headers.has('sec-fetch-mode') && headers.get('sec-fetch-mode') !== 'navigate') ||
    (accept != null && !/(?:^|,)\s*(?:text\/html|application\/xhtml\+xml)\s*(?:[,;]|$)/i.test(accept)) ||
    ['rsc', 'next-router-state-tree', 'next-router-prefetch', 'next-router-segment-prefetch'].some((key) =>
      headers.has(key),
    ) ||
    ['purpose', 'sec-purpose'].some((k) => /prefetch|prerender/i.test(headers.get(k) ?? ''))
  )
    return NextResponse.next();
  // Render this request in the new mode too, without redirecting through an internal proxy origin.
  request.cookies.set(VIEW_COOKIE, mode);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.headers.set('Cache-Control', 'private, no-store');
  response.cookies.set(VIEW_COOKIE, mode, {
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    maxAge: 31536000,
  });
  return response;
}
// Match before Next strips Flight headers from the request passed to proxy().
export const config = {
  matcher: [
    {
      source: '/((?!api/|_next/|favicon.ico|robots.txt|sitemap.xml).*)',
      missing: [
        { type: 'header', key: 'rsc' },
        { type: 'header', key: 'next-router-state-tree' },
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'next-router-segment-prefetch' },
      ],
    },
  ],
};
