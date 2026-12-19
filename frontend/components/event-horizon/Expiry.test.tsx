/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import { Expiry } from './Expiry';

afterEach(() => { jest.useRealTimers(); });

test('withdraws content exactly at the deadline without refetching', () => {
  jest.useFakeTimers();
  const { container } = render(<Expiry seconds={2} kind="Paste">private</Expiry>);
  expect(screen.getByText('private')).toBeVisible();
  act(() => { jest.advanceTimersByTime(2000); });
  expect(screen.queryByText('private')).toBeNull();
  expect(container.querySelector('[data-motion=expired]')).toBeInTheDocument();
  expect(screen.getByRole('heading')).toHaveTextContent('Paste Expired');
});

test.each([0, -1])('hides already expired files immediately at %i seconds', seconds => {
  jest.useFakeTimers();
  render(<Expiry seconds={seconds} kind="File">private</Expiry>);
  expect(screen.queryByText('private')).toBeNull();
  expect(screen.getByRole('heading')).toHaveTextContent('File Expired');
  act(() => { jest.advanceTimersByTime(60000); });
  expect(screen.queryByText('private')).toBeNull();
  expect(document.querySelector('[data-motion=expired]')).toBeInTheDocument();
});

test('does not schedule a deadline for non-expiring files', () => {
  jest.useFakeTimers();
  render(<Expiry seconds={null} kind="File">available</Expiry>);
  expect(jest.getTimerCount()).toBe(0);
  expect(screen.getByText('available')).toBeVisible();
});
