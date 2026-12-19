/** @jest-environment jsdom */
import '@testing-library/jest-dom';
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
