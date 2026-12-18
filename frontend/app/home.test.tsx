/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import { getRecentPastes } from '@/lib/api';
import HomePage from './page';

jest.mock('@/lib/api', () => ({ getRecentPastes: jest.fn() }));
const original = process.env.EVENT_HORIZON_ENABLED;
afterEach(() => {
  if (original === undefined) delete process.env.EVENT_HORIZON_ENABLED;
  else process.env.EVENT_HORIZON_ENABLED = original;
});
beforeEach(() => {
  jest.mocked(getRecentPastes).mockResolvedValue({ pastes: [], files: [] });
});

test('legacy home remains the default', async () => {
  delete process.env.EVENT_HORIZON_ENABLED;
  render(await HomePage());
  expect(screen.getByRole('heading', {name: 'DARKCOPY'})).toBeVisible();
});

test('opt-in home links to the existing routes and handles an empty feed', async () => {
  process.env.EVENT_HORIZON_ENABLED = 'true';
  render(await HomePage());
  expect(screen.queryByRole('heading', {name: 'DarkCopy'})).toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Create paste'})).toHaveAttribute('href', '/new');
  expect(screen.getByRole('link', {name: 'Upload file'})).toHaveAttribute('href', '/upload');
  expect(screen.getByRole('status')).toHaveTextContent('No public shares yet');
});
test('public feed sorts recent items and filters by type without losing links', async () => {
  process.env.EVENT_HORIZON_ENABLED = 'true';
  jest.mocked(getRecentPastes).mockResolvedValue({
    pastes: [{ slug: 'text1', title: '', language: 'rust', created_at: '2024-02-01T00:00:00Z', expires_at: null }],
    files: [{ slug: 'file1', filename: 'photo.jpg', mime_type: 'image/jpeg', size_bytes: 800, created_at: '2024-03-01T00:00:00Z', expires_at: null }],
  });
  render(await HomePage());
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('photo.jpg');
  expect(screen.getByRole('link', { name: /photo.jpg/ })).toHaveAttribute('href', '/f/file1');
  fireEvent.click(screen.getByRole('button', {name: 'Text'}));
  expect(screen.queryByText('photo.jpg')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Untitled/ })).toHaveAttribute('href', '/text1');
  fireEvent.click(screen.getByRole('button', {name: 'Files'}));
  expect(screen.getByRole('button', {name: 'Files'})).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByRole('searchbox')).toHaveAttribute('name', 'q');
});
