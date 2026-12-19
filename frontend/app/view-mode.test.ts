/** @jest-environment node */
import { NextRequest } from 'next/server';
import { unstable_doesMiddlewareMatch as matches } from 'next/experimental/testing/server';
import { config, proxy } from '../proxy';

test('excludes Flight requests before Next strips their headers', () => {
  const url = '/?view=legacy';
  expect(matches({ config, url })).toBe(true);
  expect(matches({ config, url, headers: { rsc: '1' } })).toBe(false);
});

test.each(['modern', 'legacy'])('switches to %s on a deep link without dropping query data', (mode) => {
  const request = new NextRequest(`https://example.org/search?view=${mode}&q=a%2Bb`);
  const res = proxy(request);
  expect(res.headers.get('location')).toBeNull();
  expect(request.nextUrl.searchParams.get('q')).toBe('a+b');
  expect(request.cookies.get('darkcopy-view')?.value).toBe(mode);
  expect(res.cookies.get('darkcopy-view')).toMatchObject({
    value: mode,
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
  });
  expect(res.headers.get('cache-control')).toContain('no-store');
});
test.each([
  '/?view=invalid',
  '/api/upload?view=legacy',
  '/_next/static/app.js?view=legacy',
  '/?view=legacy&view=modern',
])('ignores %s', (path) => {
  expect(proxy(new NextRequest('https://example.org' + path)).cookies.getAll()).toHaveLength(0);
});
test('persists document navigation', () => {
  const headers = { 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate', accept: 'text/html' };
  const request = new NextRequest('https://example.org/?view=legacy', { headers });
  expect(proxy(request).cookies.get('darkcopy-view')?.value).toBe('legacy');
});
test.each<Record<string, string>>([
  { 'sec-fetch-dest': 'image' },
  { 'sec-fetch-dest': 'iframe', 'sec-fetch-mode': 'navigate' },
  { 'sec-fetch-mode': 'cors', accept: 'text/html' },
  { 'sec-fetch-dest': 'empty' },
  { accept: 'text/x-component' },
  { accept: 'application/json' },
  { rsc: '1' },
  { 'next-router-state-tree': '[]' },
  { 'next-router-segment-prefetch': '/_tree' },
  { purpose: 'prefetch' },
  { 'next-router-prefetch': '1' },
  { 'sec-purpose': 'prefetch;prerender' },
])('ignores non-document or speculative requests: %j', (headers) => {
  const request = new NextRequest('https://example.org/?view=legacy', { headers });
  expect(proxy(request).cookies.getAll()).toHaveLength(0);
  expect(request.cookies.has('darkcopy-view')).toBe(false);
});
