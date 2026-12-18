/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import NewPastePage from './new/page';
import UploadPage from './upload/page';

jest.mock('@/lib/api', () => ({
  getNewPasteOptions: async () => ({ languages: [], expiryOptions: [] }),
  getUploadOptions: async () => ({ expiry_options: [], visibilities: [], max_file_size: 200 }),
}));
jest.mock('next/navigation', () => ({ useRouter: jest.fn(), useSearchParams: jest.fn() }));

test.each([['Create paste', NewPastePage], ['Upload file', UploadPage]] as const)(
  '%s integrates a single motion panel with the existing form', async (label, Page) => {
    const { container } = render(await Page());
    expect(screen.queryByRole('heading', { name: label })).toBeVisible();
    expect(container.querySelectorAll('.eh-compose canvas')).toHaveLength(1);
  },
);
