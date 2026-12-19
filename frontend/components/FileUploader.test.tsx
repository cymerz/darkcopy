/**
 * @jest-environment jsdom
 */
// components/FileUploader.test.tsx
import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { FileUploader, visibilityLabel } from './FileUploader';
import { formatFileSize } from '@/lib/utils';
import type { ExpiryOption } from '@/lib/types';
import { presignUpload, registerUploadedFile } from '@/lib/api';

jest.mock('@/lib/api', () => ({ presignUpload: jest.fn(), registerUploadedFile: jest.fn() }));

// --- Fixtures --------------------------------------------------------------

const EXPIRY_OPTIONS: ExpiryOption[] = [
  { label: '1 Hour', duration: 60 },
  { label: '24 Hours', duration: 1440 },
];

const VISIBILITIES = ['public', 'unlisted', 'password_protected'];

function renderUploader() {
  return render(
    <FileUploader expiryOptions={EXPIRY_OPTIONS} visibilities={VISIBILITIES} />,
  );
}

// --- Tests -----------------------------------------------------------------

describe('visibilityLabel', () => {
  it('maps known backend visibility values to English labels', () => {
    expect(visibilityLabel('public')).toBe('PUBLIC');
    expect(visibilityLabel('unlisted')).toBe('UNLISTED');
    expect(visibilityLabel('password_protected')).toBe('PROTECTED');
  });

  it('falls back to the raw value for unknown visibilities', () => {
    expect(visibilityLabel('something_else')).toBe('SOMETHING_ELSE');
  });
});

describe('FileUploader', () => {
  it('can remove the selected draft file before transfer', () => {
    const {container} = renderUploader();
    fireEvent.drop(screen.getByLabelText(/Upload zone/), {dataTransfer: {files: [new File(['data'], 'note.txt')]}});
    expect(container.querySelector('[data-draft=true]')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Remove file'}));
    expect(screen.queryByText('note.txt')).not.toBeInTheDocument();
    expect(container.querySelector('[data-draft=true]')).toBeNull();
  });
  it('does not pulse on successful S3 transfer if registration fails', async () => {
    const xhr = new XMLHttpRequest();
    const send = jest.spyOn(xhr, 'send').mockImplementation(() => {});
    jest.spyOn(window, 'XMLHttpRequest').mockImplementation(() => xhr);
    jest.mocked(presignUpload).mockResolvedValue({
      upload_url: '/test-storage', slug: 'direct', storage_key: 'object',
    } as Awaited<ReturnType<typeof presignUpload>>);
    jest.mocked(registerUploadedFile).mockRejectedValue(new Error('Registration failed'));
    try {
      const { container } = render(<FileUploader useDirectUpload expiryOptions={EXPIRY_OPTIONS} visibilities={VISIBILITIES} />);
      fireEvent.drop(screen.getByLabelText(/Upload zone/), { dataTransfer: { files: [new File(['abc'], 'x.txt')] } });
      fireEvent.click(screen.getByRole('button', { name: 'Upload file' }));
      await waitFor(() => expect(send).toHaveBeenCalled());
      Object.defineProperty(xhr, 'status', {value: 204});
      act(() => { xhr.dispatchEvent(new Event('load')); });
      expect(container.querySelector('[data-motion=finalizing]')).toBeInTheDocument();
      expect(await screen.findByRole('alert')).toHaveTextContent('Registration failed');
      expect(container.querySelector('[data-motion=error]')).toBeInTheDocument();
      expect(container.querySelector('[data-motion=success]')).toBeNull();
    } finally { jest.restoreAllMocks(); }
  });
  it('renders the drop zone, "Browse files" button, expiry, and visibility controls', () => {
    renderUploader();
    expect(screen.getByText(/Drop a file here/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Browse files' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Expires in')).toHaveValue('1440');
    expect(screen.getByLabelText('Visibility')).toHaveValue('unlisted');
    expect(screen.getByRole('option', {name:/^PUBLIC$/i})).toBeInTheDocument();
    expect(screen.getByRole('option', {name:/^UNLISTED$/i})).toBeInTheDocument();
    expect(screen.getByRole('option', {name:/^PROTECTED$/i})).toBeInTheDocument();
  });

  it('shows "Release file here" on dragover (Req 5.3)', () => {
    renderUploader();
    const dropZone = screen.getByLabelText(/Upload zone/);
    fireEvent.dragOver(dropZone);
    expect(document.querySelector('[data-motion=dragging]')).toBeInTheDocument();
    expect(screen.getByText('Release file here')).toBeInTheDocument();

    fireEvent.dragLeave(dropZone);
    expect(screen.queryByText('Release file here')).not.toBeInTheDocument();
  });

  it('displays file name and formatted size after a drop (Req 5.4)', () => {
    renderUploader();
    const dropZone = screen.getByLabelText(/Upload zone/);

    const bytes = 2048;
    const file = new File(['x'.repeat(bytes)], 'report.pdf', {
      type: 'application/pdf',
    });

    fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });

    expect(screen.getByText('report.pdf')).toBeInTheDocument();
    // File size is rendered via formatFileSize (2048 bytes -> "2.0 KB").
    expect(
      screen.getByText(new RegExp(formatFileSize(bytes))),
    ).toBeInTheDocument();
  });

  it('reveals the password field only for password_protected (Req 5.5)', () => {
    renderUploader();
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Visibility'), {target:{value:'password_protected'}});
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });

  it('uploads via XMLHttpRequest and shows a copyable URL on 201 (Req 5.6, 5.8)', async () => {
    // Minimal XHR mock capturing the upload lifecycle.
    const sendMock = jest.fn();
    const openMock = jest.fn();
    const setRequestHeaderMock = jest.fn();

    class MockXHR {
      static instances: MockXHR[] = [];
      upload = { onprogress: null as ((e: ProgressEvent) => void) | null };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      status = 0;
      responseText = '';
      open = openMock;
      setRequestHeader = setRequestHeaderMock;
      abort = jest.fn();
      send = (body: FormData) => {
        sendMock(body);
        MockXHR.instances.push(this);
      };
    }

    const original = global.XMLHttpRequest;
    // @ts-expect-error - assigning a minimal mock for the test
    global.XMLHttpRequest = MockXHR;

    try {
      renderUploader();
      const dropZone = screen.getByLabelText(/Upload zone/);
      const file = new File(['hello'], 'note.txt', { type: 'text/plain' });
      fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });

      fireEvent.click(screen.getByRole('button', { name: 'Upload file' }));

      expect(openMock).toHaveBeenCalledWith('POST', '/api/upload');
      expect(setRequestHeaderMock).toHaveBeenCalledWith(
        'Accept',
        'application/json',
      );

      // Verify the exact backend multipart field names.
      const sentForm = sendMock.mock.calls[0][0] as FormData;
      expect(sentForm.get('file')).toBeInstanceOf(File);
      expect(sentForm.get('visibility')).toBe('unlisted');
      expect(sentForm.get('expires_in')).toBe('1440');

      // Simulate a successful response.
      const xhr = MockXHR.instances[0];
      xhr.status = 201;
      xhr.responseText = JSON.stringify({
        success: true,
        slug: 'abc123',
        url: '/f/abc123',
      });
      act(() => xhr.onload?.());

      const urlInput = (await screen.findByLabelText(
        'File link',
      )) as HTMLInputElement;
      expect(urlInput.value).toContain('/f/abc123');
      expect(document.querySelector('[data-motion=success]')).toBeInTheDocument();
    } finally {
      global.XMLHttpRequest = original;
    }
  });

  it('keeps a completed byte transfer in uploading state until the server returns a URL', async () => {
    class ProgressXHR {
      static instance: ProgressXHR;
      upload = { onprogress: null as ((e: ProgressEvent) => void) | null };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      status = 0;
      responseText = '';
      open = jest.fn();
      setRequestHeader = jest.fn();
      abort = jest.fn();
      send = () => { ProgressXHR.instance = this; };
    }
    const original = global.XMLHttpRequest;
    // @ts-expect-error - assigning a minimal mock for the test
    global.XMLHttpRequest = ProgressXHR;
    try {
      renderUploader();
      fireEvent.drop(screen.getByLabelText(/Upload zone/), { dataTransfer: { files: [new File(['abc'], 'x.txt')] } });
      fireEvent.click(screen.getByRole('button', { name: 'Upload file' }));
      const motion = () => document.querySelector('[data-motion]');
      expect(motion()).toHaveAttribute('data-motion', 'uploading');
      expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
      act(() => ProgressXHR.instance.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 } as ProgressEvent));
      expect(motion()).toHaveAttribute('data-progress', '0.5');
      act(() => ProgressXHR.instance.upload.onprogress?.({ lengthComputable: true, loaded: 3, total: 3 } as ProgressEvent));
      expect(screen.getByText('100%')).toBeInTheDocument();
      expect(motion()).toHaveAttribute('data-motion', 'finalizing');
      expect(screen.queryByRole('heading',{name:'File ready to share'})).toBeNull();
      ProgressXHR.instance.status = 201;
      ProgressXHR.instance.responseText = '{}';
      act(() => ProgressXHR.instance.onload?.());
      expect(motion()).toHaveAttribute('data-motion', 'error');
    } finally { global.XMLHttpRequest = original; }
  });

  it('shows the size-limit message on HTTP 413 (Req 5.9)', async () => {
    class MockXHR {
      static instances: MockXHR[] = [];
      upload = { onprogress: null as ((e: ProgressEvent) => void) | null };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      status = 0;
      responseText = '';
      open = jest.fn();
      setRequestHeader = jest.fn();
      abort = jest.fn();
      send = () => {
        MockXHR.instances.push(this);
      };
    }

    const original = global.XMLHttpRequest;
    // @ts-expect-error - assigning a minimal mock for the test
    global.XMLHttpRequest = MockXHR;

    try {
      renderUploader();
      const dropZone = screen.getByLabelText(/Upload zone/);
      const file = new File(['big'], 'big.bin', {
        type: 'application/octet-stream',
      });
      fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });
      fireEvent.click(screen.getByRole('button', { name: 'Upload file' }));

      const xhr = MockXHR.instances[0];
      xhr.status = 413;
      xhr.responseText = '';
      act(() => xhr.onload?.());

      await waitFor(() =>
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Size exceeds max 100.0 MB',
        ),
      );
    } finally {
      global.XMLHttpRequest = original;
    }
  });

  it('shows the backend error message on other errors (Req 5.10)', async () => {
    class MockXHR {
      static instances: MockXHR[] = [];
      upload = { onprogress: null as ((e: ProgressEvent) => void) | null };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      status = 0;
      responseText = '';
      open = jest.fn();
      setRequestHeader = jest.fn();
      abort = jest.fn();
      send = () => {
        MockXHR.instances.push(this);
      };
    }

    const original = global.XMLHttpRequest;
    // @ts-expect-error - assigning a minimal mock for the test
    global.XMLHttpRequest = MockXHR;

    try {
      renderUploader();
      const dropZone = screen.getByLabelText(/Upload zone/);
      const file = new File(['x'], 'x.txt', { type: 'text/plain' });
      fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });
      fireEvent.click(screen.getByRole('button', { name: 'Upload file' }));

      const xhr = MockXHR.instances[0];
      xhr.status = 400;
      xhr.responseText = JSON.stringify({
        error: 'Invalid expiration duration format',
        code: 'INVALID_EXPIRY',
        status: 400,
      });
      act(() => xhr.onload?.());

      await waitFor(() =>
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Invalid expiration duration format',
        ),
      );
    } finally {
      global.XMLHttpRequest = original;
    }
  });
});
it('uses available server defaults when preferred values are missing',()=>{
  render(<FileUploader visibilities={['public']} expiryOptions={[EXPIRY_OPTIONS[0]]} />);
  expect(screen.getByLabelText('Visibility')).toHaveValue('public');
  expect(screen.getByLabelText('Expires in')).toHaveValue('60');
  expect(screen.queryByRole('button',{name:'Upload file'})).toBeNull();
});