'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { startOrbit } from './renderer';

export type MotionState = 'idle' | 'composing' | 'dragging' | 'uploading' | 'finalizing' | 'success' | 'error' | 'expired';
export interface MotionProps {
  compact?: boolean;
  state?: MotionState;
  progress?: number;
}

const preference = 'darkcopy:pause-motion';
const query = '(prefers-reduced-motion: reduce)';
let sessionPause: boolean | undefined;

function subscribe(notify: () => void) {
  const media = window.matchMedia?.(query);
  media?.addEventListener('change', notify);
  window.addEventListener(preference, notify);
  return () => {
    media?.removeEventListener('change', notify);
    window.removeEventListener(preference, notify);
  };
}

function motionMode() {
  if (!window.matchMedia || window.matchMedia(query).matches) return 'static';
  try { return localStorage.getItem(preference) === '1' ? 'paused' : 'playing'; }
  catch { return sessionPause ? 'paused' : 'playing'; }
}

function toggle() {
  sessionPause = motionMode() === 'playing';
  try { localStorage.setItem(preference, sessionPause ? '1' : '0'); } catch { /* session only */ }
  document.documentElement.toggleAttribute('data-motion-paused', sessionPause);
  window.dispatchEvent(new Event(preference));
}

export function Background({ compact = false, state = 'idle', progress }: MotionProps) {
  const mode = useSyncExternalStore(subscribe, motionMode, () => 'static');
  const canvas = useRef<HTMLCanvasElement>(null);
  const playing = mode === 'playing';
  useEffect(() => {
    if (playing && canvas.current && typeof ResizeObserver !== 'undefined') {
      return startOrbit(canvas.current, compact);
    }
  }, [playing, compact]);

  return (
    <div className={compact ? 'eh-motion eh-banner' : 'eh-motion'} data-motion={state}
      data-progress={progress} data-playback={mode}>
      <canvas ref={canvas} aria-hidden="true" />
      {mode !== 'static' && (
        <button type="button" className="eh-pause" onClick={toggle}
          aria-label={playing ? 'Pause animation' : 'Play animation'}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
            <path d={playing ? 'M5 4h4v16H5zM15 4h4v16h-4z' : 'M6 3v18l14-9z'} />
          </svg>
        </button>
      )}
    </div>
  );
}