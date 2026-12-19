/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { cloneElement } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import FileViewPage from '@/app/f/[slug]/page';
import { getFile } from '@/lib/api';
jest.mock('@/lib/api', () => ({ getFile: jest.fn() }));
jest.mock('../ReportButton', () => ({ ReportButton: () => null }));
const page = () => FileViewPage({ params: Promise.resolve({ slug: 'note' }) });
test('shows metadata but waits for a click before loading media', async () => {
  const headers = new Map([
    ['content-type', 'image/png'],
    ['content-disposition', 'attachment; filename="note.png"'],
    ['content-length', '2048'],
    ['x-downloads-count', '12'],
    ['x-file-md5', 'sample'],
  ]);
  jest.mocked(getFile).mockResolvedValue({ status: 200, headers } as unknown as Response);
  render(await page());
  expect(screen.getByRole('heading', { name: 'note.png' })).toBeVisible();
  expect(screen.getByText('2.0 KB')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Download file' })).toHaveAttribute('href', '/api/f/note/direct');
  expect(screen.queryByRole('img')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Preview image' }));
  expect(screen.getByRole('img')).toHaveAttribute('src', '/api/f/note/direct?preview=true');
  expect(screen.getByText('sample')).toBeInTheDocument();
});
test('expired files never display download controls', async () => {
  jest.mocked(getFile).mockResolvedValue({ status: 410 } as Response);
  render(await page());
  expect(screen.getByRole('heading', { name: 'File Expired' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Download file' })).toBeNull();
});
let mockClassic = false;
jest.mock('@/lib/currentView', () => ({ isLegacyView: async () => mockClassic }));
test('classic file viewer preserves on-demand preview', async () => {
  mockClassic = true;
  jest
    .mocked(getFile)
    .mockResolvedValue({
      status: 200,
      headers: new Map([['content-type', 'video/mp4']]),
    } as unknown as Response);
  const { container } = render(await page());
  expect(screen.getByRole('heading')).toHaveTextContent('FILE_INSPECTOR.SYS');
  expect(screen.getByText('TTL: NEVER')).toBeVisible();
  expect(container.querySelector('video')).toBeNull();
  expect(screen.getByRole('link', { name: /download file/i })).toHaveAttribute('href', '/api/f/note/direct');
});
test('classic file viewer counts down an absolute expiry without relative seconds', async () => {
  mockClassic = true;
  jest.useFakeTimers();
  try {
    const expiresAt = new Date(Date.now() + 30000).toISOString();
    const headers = new Map([['x-file-expires-at', expiresAt]]);
    jest.mocked(getFile).mockResolvedValue({ status: 200, headers } as unknown as Response);
    const guard = await page();
    const info = guard.props.children;
    // The header parser normally derives both values. Exercise the absolute-only viewer input.
    expect(info.props.metadata.remainingSeconds).toBe(30);
    const metadata = { ...info.props.metadata, remainingSeconds: null };
    render(cloneElement(guard, { seconds: null }, cloneElement(info, { metadata })));
    expect(screen.getByRole('timer')).toHaveTextContent('30 seconds remaining');
    expect(screen.queryByText('TTL: NEVER')).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});
