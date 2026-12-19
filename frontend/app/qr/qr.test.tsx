/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import QRCode from 'qrcode';
import { ViewMode } from '@/components/ViewMode';
import QRGeneratorPage from './page';
const mockParams = new URLSearchParams();
jest.mock('next/navigation', () => ({ useSearchParams: () => mockParams }));
jest.mock('qrcode', () => ({ toCanvas: jest.fn(async () => undefined) }));
afterEach(() => {
  mockParams.delete('path');
  jest.clearAllMocks();
});
test('modern QR accepts local file paths, clears output and disables download', async () => {
  mockParams.set('path', '/f/sample');
  render(<QRGeneratorPage />);
  expect(screen.getByRole('heading', { name: 'QR code generator' })).toBeVisible();
  const dl = screen.getByRole('button', { name: 'Download PNG' });
  await waitFor(() => expect(dl).toBeEnabled());
  expect(screen.getByLabelText('Link or text')).toHaveValue(location.origin + '/f/sample');
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(dl).toBeDisabled();
  expect(document.querySelector('canvas')).toBeNull();
});
test('classic keeps its terminal interface', () => {
  render(
    <ViewMode legacy>
      <QRGeneratorPage />
    </ViewMode>,
  );
  expect(screen.getByRole('heading')).toHaveTextContent('QR_GENERATOR.SYS');
  expect(screen.getByRole('button', { name: 'DOWNLOAD QR CODE' })).toBeDisabled();
});
test('a failed render cannot download the previous code', async () => {
  render(<QRGeneratorPage />);
  const input = screen.getByLabelText('Link or text');
  fireEvent.change(input, { target: { value: 'hello' } });
  const dl = screen.getByRole('button', { name: 'Download PNG' });
  await waitFor(() => expect(dl).toBeEnabled());
  jest.mocked(QRCode.toCanvas).mockRejectedValueOnce(new Error('too long') as never);
  fireEvent.change(input, { target: { value: 'long' } });
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(dl).toBeDisabled();
});
