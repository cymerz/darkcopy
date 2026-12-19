/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { Busy, RouteLoading } from './LoadingSkeleton';
import Route0 from '@/app/new/loading';
import Route1 from '@/app/upload/loading';
import Route2 from '@/app/[slug]/loading';
import Route3 from '@/app/f/[slug]/loading';
import Route4 from '@/app/[slug]/unlock/loading';
import Route5 from '@/app/f/[slug]/unlock/loading';
import Route6 from '@/app/search/loading';
import Route7 from '@/app/docs/loading';
import Route8 from '@/app/tos/loading';
import Route9 from '@/app/qr/loading';
import Route10 from '@/app/admin/loading';
import Loading from '@/app/loading';

it('uses a single orbital status while the server is pending, not a legacy paste list', () => {
  const { container, unmount } = render(<Loading />);
  expect(screen.getByRole('status')).toHaveAccessibleName('Loading DarkCopy');
  expect(container.querySelector('.eh-route .eh-orb')).toBeInTheDocument();
  expect(container.querySelector('.eh-progress')).toHaveAttribute('aria-hidden', 'true');
  expect(container.querySelector('.animate-pulse, .bg-accent')).toBeNull();
  unmount();
  expect(document.querySelector('.eh-progress')).toBeNull();
});
it('renders a compact, accessible indicator for pending actions', () => {
  render(<Busy inline label="Checking password" />);
  expect(screen.getByRole('status')).toHaveClass('eh-inline');
});
it('shows a non-interactive workspace skeleton instead of a paste list', () => {
  const { container } = render(<RouteLoading variant="editor" label="Loading paste editor" />);
  expect(container.querySelector('[data-loading="editor"] .eh-placeholder')).toBeInTheDocument();
  expect(container.querySelector('button,input,textarea,canvas')).toBeNull();
});
it.each([
  [Route0, 'editor', 'Loading paste editor'],
  [Route1, 'upload', 'Loading file uploader'],
  [Route2, 'paste', 'Loading paste'],
  [Route3, 'file', 'Loading file'],
  [Route4, 'unlock', 'Loading paste unlock'],
  [Route5, 'unlock', 'Loading file unlock'],
  [Route6, 'list', 'Loading search results'],
  [Route7, 'page', 'Loading documentation'],
  [Route8, 'page', 'Loading terms'],
  [Route9, 'qr', 'Loading QR generator'],
  [Route10, 'list', 'Loading dashboard'],
] as const)('provides a matching accessible loader for %p %s %s', (Page, variant, label) => {
  const { container } = render(<Page />);
  expect(screen.getByRole('status')).toHaveAccessibleName(label);
  expect(container.querySelector('.eh-route')).toHaveAttribute('data-loading', variant);
  expect(container.querySelectorAll('.eh-progress')).toHaveLength(1);
});
