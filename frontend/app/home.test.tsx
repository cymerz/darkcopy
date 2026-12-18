/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import { getRecentPastes } from '@/lib/api';
import HomePage from './(home)/page';

jest.mock('@/lib/api', () => ({ getRecentPastes: jest.fn() }));
beforeEach(() => {
  jest.mocked(getRecentPastes).mockResolvedValue({ pastes: [], files: [] });
});

test('legacy home is available only on explicit request', async () => {
  render(await HomePage({searchParams: Promise.resolve({view: 'legacy'})}));
  expect(screen.queryByRole('link', {name: 'Back to DarkCopy'})).toHaveAttribute('href', '/');
  expect(screen.getByRole('heading', {name: 'DARKCOPY'})).toBeVisible();
});

test('default home links to the existing routes and handles an empty feed', async () => {
  render(await HomePage({searchParams: Promise.resolve({})}));
  expect(document.querySelector('.eh-scene canvas[aria-hidden=true]')).toBeInTheDocument();
  expect(screen.queryByRole('heading', {name: 'DarkCopy'})).toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Create paste'})).toHaveAttribute('href', '/new');
  expect(screen.getByRole('link', {name: 'Upload file'})).toHaveAttribute('href', '/upload');
  expect(screen.getByRole('link', {name: 'Legacy UI'})).toHaveAttribute('href', '/?view=legacy');
  expect(screen.getByRole('status')).toHaveTextContent('No public shares yet');
});
test('public feed sorts recent items and filters by type without losing links', async () => {
  jest.mocked(getRecentPastes).mockResolvedValue({
    pastes: [{ slug: 'text1', title: '', language: 'rust', created_at: '2024-02-01T00:00:00Z', expires_at: null }],
    files: [{ slug: 'file1', filename: 'photo.jpg', mime_type: 'image/jpeg', size_bytes: 800, created_at: '2024-03-01T00:00:00Z', expires_at: null }],
  });
  render(await HomePage({searchParams: Promise.resolve({})}));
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
