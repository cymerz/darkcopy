/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { Background } from './Background';

beforeEach(() => {
  window.localStorage.clear();
  window.matchMedia = jest.fn().mockReturnValue({
    matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn(),
  });
});

test('pausing persists between navigation and the compact view', () => {
  const view = render(<Background />);
  fireEvent.click(screen.getByRole('button', {name: 'Pause animation'}));
  view.unmount();
  render(<Background compact state="dragging" />);
  expect(screen.getByRole('button', {name: 'Play animation'})).toBeVisible();
});

test('reduced motion never initializes the canvas', () => {
  const media = window.matchMedia('');
  Object.assign(media, { matches: true });
  const context = jest.spyOn(HTMLCanvasElement.prototype, 'getContext');
  const view = render(<Background />);
  expect(context).not.toHaveBeenCalled();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  view.unmount();
  expect(media.removeEventListener).toHaveBeenCalled();
  context.mockRestore();
});
