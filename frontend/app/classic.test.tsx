/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { ViewMode } from '@/components/ViewMode';
import { Busy, RouteLoading } from '@/components/LoadingSkeleton';
import { Expiry } from '@/components/event-horizon/Expiry';
import { PasswordGate } from '@/components/PasswordGate';
import NotFound from './not-found';
import ErrorPage from './error';
import New from './new/page';
import Upload from './upload/page';
jest.mock('next/navigation', () => ({ useRouter: jest.fn(), useSearchParams: jest.fn() }));
jest.mock('@/lib/api', () => ({
  getNewPasteOptions: async () => ({ languages: [], expiryOptions: [] }),
  getUploadOptions: async () => ({ expiry_options: [], visibilities: [], max_file_size: 200 }),
}));
test.each([
  ['INITIALIZE_PASTE.EXE', New],
  ['UPLOAD_FILE.SYS', Upload],
] as const)('classic composer %s', async (label, page) => {
  const { container } = render(<ViewMode legacy>{await page()}</ViewMode>);
  expect(screen.getByRole('heading')).toHaveTextContent(label);
  expect(container.querySelector('.dc-page,.dc-editor,.dc-drop')).toBeNull();
  expect(container.querySelector('textarea,input[type=file]')).not.toBeNull();
});
test('classic access, missing, expired and error screens stay in terminal mode', () => {
  const { container } = render(
    <ViewMode legacy>
      <PasswordGate resourceType="paste" slug="sample" />
      <Expiry kind="File" seconds={0} />
      <NotFound />
      <ErrorPage reset={jest.fn()} />
    </ViewMode>,
  );
  expect(container.querySelector('.dc-page,.dv-card')).toBeNull();
  expect(screen.getByText(/ACCESS_RESTRICTED/)).toBeVisible();
  expect(screen.getAllByRole('heading')).toHaveLength(4);
});
test('classic route and inline feedback have no orbital loader', () => {
  const { container } = render(
    <ViewMode legacy>
      <RouteLoading />
      <Busy label="Saving" />
    </ViewMode>,
  );
  expect(screen.getAllByRole('status')).toHaveLength(2);
  expect(container.querySelector('.eh-route,.eh-busy,.eh-orb')).toBeNull();
});
test('mode switches preserve the path, other parameters and client-only fragment', () => {
  window.history.replaceState(null, '', '/example?view=legacy&foo=bar#sample');
  render(<ViewMode legacy>Classic</ViewMode>);
  expect(location.pathname + location.search + location.hash).toBe('/example?foo=bar#sample');
});
