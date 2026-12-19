/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import NotFound from '@/app/not-found';
import { ReportButton } from '../ReportButton';
import { PasswordGate } from '../PasswordGate';
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@marsidev/react-turnstile', () => ({ Turnstile: () => null }));
jest.mock('@/lib/api', () => ({ submitReport: jest.fn() }));
test('missing links do not claim expiry', () => {
  render(<NotFound />);
  expect(screen.getByRole('heading', { name: 'Link unavailable' })).toBeVisible();
  expect(screen.queryByText(/expired/i)).toBeNull();
});
test('reports open a dismissible dialog and require a challenge', () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
  render(<ReportButton slug="example" resourceType="paste" />);
  fireEvent.click(screen.getByRole('button', { name: 'Report' }));
  expect(screen.getByRole('dialog', { name: 'Report content' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Submit report' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});
test.each(['paste', 'file'] as const)('protected %s keeps a required password field', (resourceType) => {
  render(<PasswordGate resourceType={resourceType} slug="demo" />);
  expect(screen.getByLabelText('Password')).toBeRequired();
  expect(screen.getByRole('heading', { name: `Protected ${resourceType}` })).toBeVisible();
});
