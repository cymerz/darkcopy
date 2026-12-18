/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { ComposerDialog } from './ComposerDialog';

const mockBack = jest.fn();
jest.mock('next/navigation', () => ({useRouter: () => ({back: mockBack})}));
beforeEach(() => {
  mockBack.mockReset();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});

test('focuses the editor and allows cancelling a dirty close', () => {
  render(<main><div className="horizon" /></main>);
  const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(<ComposerDialog title="Create paste"><textarea name="content" data-draft="true" /></ComposerDialog>);
  const modal = screen.getByRole('dialog', {name: 'Create paste'});
  expect(screen.getByRole('textbox')).toHaveFocus();
  fireEvent(modal, new Event('cancel', { cancelable: true }));
  expect(mockBack).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Close editor' }));
  expect(mockBack).toHaveBeenCalledTimes(1);
  confirm.mockRestore();
});

test('ignores interior clicks and lets a clean backdrop close return home', () => {
  render(<main><div className="horizon" /></main>);
  render(<ComposerDialog title="Upload file"><button>Choose file</button></ComposerDialog>);
  fireEvent.click(screen.getByText('Choose file'));
  expect(mockBack).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('dialog'));
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test('navigation from outside the landing page renders a standalone composer', () => {
  render(<ComposerDialog title="Upload file"><button>Choose file</button></ComposerDialog>);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Choose file')).toBeVisible();
});
