/**
 * @jest-environment jsdom
 */
// components/PasteForm.test.tsx
import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useSearchParams } from 'next/navigation';
import { stageFork } from './event-horizon/fork';
import { PasteForm } from './PasteForm';
import type { ExpiryOption, Language } from '@/lib/types';
import { APIError } from '@/lib/types';

// --- Mocks -----------------------------------------------------------------

const pushMock = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  useSearchParams: jest.fn(() => new URLSearchParams()),
}));

const createPasteMock = jest.fn();
jest.mock('@/lib/api', () => ({
  createPaste: (data: FormData) => createPasteMock(data),
}));

// --- Fixtures --------------------------------------------------------------

const LANGUAGES: Language[] = [
  { id: 'plaintext', name: 'Plain Text' },
  { id: 'go', name: 'Go' },
];

const EXPIRY_OPTIONS: ExpiryOption[] = [
  { label: '1 Hour', duration: 60 },
  { label: '24 Hours', duration: 1440 },
];

function renderForm() {
  return render(
    <PasteForm languages={LANGUAGES} expiryOptions={EXPIRY_OPTIONS} />,
  );
}

beforeEach(() => {
  pushMock.mockReset();
  createPasteMock.mockReset();
});

// --- Tests -----------------------------------------------------------------

describe('PasteForm', () => {
  it('consumes a fork once without storing its contents in the browser', () => {
    const params = jest.mocked(useSearchParams);
    params.mockReturnValue(new URLSearchParams('fork=1') as ReturnType<typeof useSearchParams>);
    stageFork({content: 'fork content', language: 'go', title: 'fork title'});
    const first = render(<PasteForm languages={LANGUAGES} expiryOptions={EXPIRY_OPTIONS} />, {
      reactStrictMode: true,
    });
    expect(screen.getByLabelText('Content')).toHaveValue('fork content');
    expect(screen.getByLabelText('Language')).toHaveValue('go');
    expect(screen.getByLabelText('Paste title')).toHaveValue('fork title');
    expect(sessionStorage.getItem('fork_data')).toBeNull();
    first.unmount();
    renderForm();
    expect(screen.getByLabelText('Content')).toHaveValue('');
    params.mockReset();
  });

  it('returns a one-read link without opening it, and normalizes the custom slug', async () => {
    createPasteMock.mockResolvedValue({ slug: 'my-link', url: '/my-link' });
    renderForm();
    fireEvent.change(screen.getByLabelText('Content'), { target: { value: 'once' } });
    expect(screen.queryByLabelText(/Custom link/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'More options'}));
    fireEvent.change(screen.getByLabelText(/Custom link/), {target: {value: 'My-Link!'}});
    fireEvent.click(screen.getByLabelText('Burn after reading'));
    fireEvent.click(screen.getByRole('button', {name: 'Create paste'}));
    expect(await screen.findByDisplayValue(`${window.location.origin}/my-link`)).toBeVisible();
    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.getByRole('heading',{name:'One-time link ready'})).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
    const fields = createPasteMock.mock.calls[0][0];
    expect(fields.get('burn_after_read')).toBe('true');
    expect(fields.get('custom_slug')).toBe('my-link');
  });
  it('marks drafts and reports only counts while editing multiline text', () => {
    const {container} = renderForm();
    const content = screen.getByLabelText(/Content/);
    expect(container.querySelector('[data-draft=true]')).toBeNull();
    fireEvent.change(content, {target: {value: 'alpha\nbeta'}});
    expect(container.querySelector('[data-draft=true]')).toBeInTheDocument();
    expect(screen.getByText('2 lines · 10 characters')).toBeVisible();
    fireEvent.change(content, {target: {value: ''}});
    expect(container.querySelector('[data-draft=true]')).toBeNull();
  });
  it('shows an anonymous composing state and only pulses after a valid response', async () => {
    createPasteMock.mockResolvedValue({ slug: 'test', url: '/test' });
    const { container } = renderForm();
    const state = () => container.querySelector('[data-motion]')?.getAttribute('data-motion');
    expect(state()).toBe('composing');
    fireEvent.change(screen.getByLabelText(/Content/), { target: { value: 'private text' } });
    fireEvent.submit(screen.getByRole('button', { name: /Create paste/ }));
    expect(state()).toBe('finalizing');
    await waitFor(() => expect(state()).toBe('success'));
    expect(pushMock).toHaveBeenCalledWith('/test');
    expect(container.querySelector('[data-motion]')?.outerHTML).not.toContain('private text');
  });

  it('renders content, title, language, expiry, and visibility controls', () => {
    renderForm();
    expect(screen.getByLabelText(/Content/)).toBeRequired();
    expect(screen.getByLabelText(/Paste title/)).toBeInTheDocument();
    expect(screen.getByLabelText('Language')).toBeInTheDocument();
    expect(screen.getByLabelText('Expires in')).toHaveValue('1440');
    expect(screen.getByLabelText('Visibility')).toHaveValue('unlisted');
    expect(screen.getByRole('option', {name:/^PUBLIC$/i})).toBeInTheDocument();
    expect(screen.getByRole('option', {name:/^UNLISTED$/i})).toBeInTheDocument();
    expect(screen.getByRole('option', {name:/^PROTECTED$/i})).toBeInTheDocument();
  });

  it('hides the password field until password_protected is selected (Req 2.3)', () => {
    renderForm();
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Visibility'), {target:{value:'password_protected'}});
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });

  it('renders a line number for each content line (Req 2.7)', () => {
    renderForm();
    const textarea = screen.getByLabelText(/Content/);
    fireEvent.change(textarea, { target: { value: 'line1\nline2\nline3' } });
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('submits the expected backend field names and redirects on success (Req 2.4)', async () => {
    createPasteMock.mockResolvedValue({ slug: 'abc123', url: '/abc123' });
    renderForm();

    fireEvent.change(screen.getByLabelText(/Content/), {
      target: { value: 'hello world' },
    });
    fireEvent.change(screen.getByLabelText(/Paste title/), {
      target: { value: 'My Title' },
    });
    fireEvent.change(screen.getByLabelText('Language'), {
      target: { value: 'go' },
    });
    fireEvent.change(screen.getByLabelText('Expires in'), {
      target: { value: '1440' },
    });

    fireEvent.submit(screen.getByRole('button', { name: /Create paste/ }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/abc123'));

    const formData = createPasteMock.mock.calls[0][0] as FormData;
    expect(formData.get('content')).toBe('hello world');
    expect(formData.get('title')).toBe('My Title');
    expect(formData.get('language')).toBe('go');
    expect(formData.get('expires_in')).toBe('1440');
    expect(formData.get('visibility')).toBe('unlisted');
    // Password omitted when not password_protected.
    expect(formData.get('password')).toBeNull();
  });

  it('includes the password field when password_protected is selected', async () => {
    createPasteMock.mockResolvedValue({ slug: 'pw1', url: '/pw1' });
    renderForm();

    fireEvent.change(screen.getByLabelText(/Content/), {
      target: { value: 'secret' },
    });
    fireEvent.change(screen.getByLabelText('Visibility'), {target:{value:'password_protected'}});
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 's3cr3t' },
    });

    fireEvent.submit(screen.getByRole('button', { name: /Create paste/ }));

    await waitFor(() => expect(createPasteMock).toHaveBeenCalled());
    const formData = createPasteMock.mock.calls[0][0] as FormData;
    expect(formData.get('visibility')).toBe('password_protected');
    expect(formData.get('password')).toBe('s3cr3t');
  });

  it('shows the backend error message and preserves input on failure (Req 2.5)', async () => {
    createPasteMock.mockRejectedValue(
      new APIError('Content cannot be empty', 'VALIDATION_ERROR', 400),
    );
    renderForm();

    const textarea = screen.getByLabelText(/Content/) as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: 'keep me' } });

    fireEvent.submit(screen.getByRole('button', { name: /Create paste/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Content cannot be empty',
    );
    expect(document.querySelector('[data-motion="error"]')).toBeInTheDocument();
    // Input preserved, no navigation.
    expect(textarea.value).toBe('keep me');
    expect(pushMock).not.toHaveBeenCalled();
  });
});
it('supports wrapping, focus mode, Escape and keyboard submission', async () => {
  createPasteMock.mockResolvedValue({slug:'short'});
  renderForm();
  const area = screen.getByLabelText('Content');
  fireEvent.change(area,{target:{value:'hello'}});
  fireEvent.click(screen.getByLabelText('Wrap lines'));
  expect(area).toHaveAttribute('wrap','soft');
  fireEvent.click(screen.getByLabelText('Fullscreen editor'));
  fireEvent.keyDown(area,{key:'Escape'});
  expect(screen.getByLabelText('Fullscreen editor')).toHaveAttribute('aria-pressed','false');
  fireEvent.keyDown(area,{ctrlKey:true,key:'Enter'});
  await waitFor(()=>expect(pushMock).toHaveBeenCalledWith('/short'));
});