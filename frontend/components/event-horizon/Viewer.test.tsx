/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { PasteViewer } from '../PasteViewer';
import { CountdownTimer } from '../CountdownTimer';
import { getPaste } from '@/lib/api';
import type { PasteViewResponse } from '@/lib/types';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/lib/api', () => ({ getPaste: jest.fn() }));
jest.mock('@/lib/crypto', () => ({ decryptText: jest.fn().mockResolvedValue('Unlocked') }));
jest.mock('../ReportButton', () => ({ ReportButton: () => null }));
const paste: PasteViewResponse = {
  slug: 'sample',
  title: 'Read me',
  language: 'plaintext',
  content: 'one\ntwo',
  highlighted_html: '',
  views: 3,
  created_at: '2026-01-01T00:00:00Z',
  expires_at: null,
  remaining_seconds: null,
  is_encrypted: false,
  burn_after_read: false,
  visibility: 'unlisted',
};
afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});
test('separates copy text from copy link and wraps long lines', () => {
  render(<PasteViewer paste={paste} />);
  expect(screen.getByRole('heading', { name: 'Read me' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Copy text' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Copy link' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Wrap' }));
  expect(screen.getByRole('button', { name: 'Wrap' })).toHaveAttribute('aria-pressed', 'true');
});
test('one-time content is fetched only on explicit reveal, not on expiry', async () => {
  jest.useFakeTimers();
  jest.mocked(getPaste).mockResolvedValue({ ...paste, burn_after_read: true });
  render(<PasteViewer paste={{ ...paste, burn_after_read: true, content: '', remaining_seconds: 3 }} />);
  expect(getPaste).not.toHaveBeenCalled();
  expect(screen.queryByRole('link', { name: 'Raw' })).toBeNull();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Reveal paste' }));
  });
  expect(screen.getByText('one two')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Fork' })).toBeNull();
  act(() => jest.advanceTimersByTime(3000));
  expect(screen.queryByText('one two')).toBeNull();
  expect(screen.getByRole('heading', { name: 'Paste Expired' })).toBeVisible();
  expect(getPaste).toHaveBeenCalledTimes(1);
});
test('delayed key entry keeps the original paste countdown', async () => {
  jest.useFakeTimers();
  render(<PasteViewer paste={{ ...paste, is_encrypted: true, remaining_seconds: 10 }} />);
  act(() => jest.advanceTimersByTime(7000));
  fireEvent.change(screen.getByLabelText('Decryption key'), { target: { value: 'test-key' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Decrypt paste' }));
  });
  expect(screen.getByRole('timer')).toHaveTextContent('3 seconds remaining');
  act(() => jest.advanceTimersByTime(3000));
  expect(screen.getByRole('heading', { name: 'Paste Expired' })).toBeVisible();
});
test('last minute countdown catches up after a suspended tab', () => {
  jest.useFakeTimers();
  render(<CountdownTimer remainingSeconds={41} />);
  expect(screen.getByText('41 seconds remaining')).toBeVisible();
  act(() => {
    jest.setSystemTime(Date.now() + 40000);
    window.dispatchEvent(new Event('pageshow'));
  });
  expect(screen.getByText('1 second remaining')).toBeVisible();
});
import { ViewMode } from '../ViewMode';
test('classic paste shares one-time guards and terminal viewer', async () => {
  jest.mocked(getPaste).mockResolvedValue({ ...paste, burn_after_read: true });
  render(
    <ViewMode legacy>
      <PasteViewer paste={{ ...paste, content: '', burn_after_read: true }} />
    </ViewMode>,
  );
  expect(getPaste).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: /reveal paste/i })));
  expect(screen.getByRole('heading')).toHaveTextContent('PREVIEW_PASTE.EXE');
  expect(screen.queryByRole('link', { name: /^raw$/i })).toBeNull();
  expect(getPaste).toHaveBeenCalledTimes(1);
});
