/** @jest-environment jsdom */
import { startOrbit } from './renderer';

test('stops scheduling when hidden and releases observers and frames on cleanup', async () => {
  const disconnect = jest.fn();
  const observe = jest.fn();
  window.ResizeObserver = jest.fn().mockImplementation(() => ({ observe, disconnect }));
  const raf = jest.spyOn(window, 'requestAnimationFrame').mockReturnValue(13);
  const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  const canvas = document.createElement('canvas');
  const host = document.createElement('div');
  host.append(canvas);
  Object.defineProperties(host, {clientWidth: {value: 1920}, clientHeight: {value: 1080}});
  jest.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(2);
  Object.defineProperty(canvas, 'getContext', { value: () => ({}) });
  Object.defineProperty(HTMLImageElement.prototype, 'decode', { configurable: true, value: async () => {} });
  const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const cleanup = startOrbit(canvas, false);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(raf).toHaveBeenCalledTimes(1);
  expect(canvas.width * canvas.height).toBeLessThanOrEqual(650000);
  hidden.mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(cancel).toHaveBeenCalledWith(13);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(raf).toHaveBeenCalledTimes(2);
  cleanup();
  expect(disconnect).toHaveBeenCalled();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(raf).toHaveBeenCalledTimes(2);
  jest.restoreAllMocks();
});
